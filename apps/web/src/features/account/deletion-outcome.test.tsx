import type { Session } from '@supabase/supabase-js'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Account } from './account'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

async function fillDeletionForm(onDeleted: () => void) {
  render(
    <Account
      session={{ access_token: 'synthetic' } as Session}
      onDeleted={onDeleted}
    />,
  )
  await screen.findByText('Email: reader@example.test')
  const password = screen.getByLabelText('Current password')
  fireEvent.change(password, { target: { value: 'synthetic' } })
  fireEvent.click(screen.getByRole('checkbox'))
  const button = screen.getByRole('button', {
    name: 'Delete my account',
  }) as HTMLButtonElement
  return { password, button, form: button.form! }
}

it.each([
  ['Authentication unavailable', false],
  ['Account operation unavailable', false],
  ['Account operation failed', false],
  ['Account outcome unknown', true],
  ['unexpected provider error', true],
  [null, true],
] as const)(
  'gives safe deletion guidance for 503: %s',
  async (error, unknown) => {
    const onDeleted = vi.fn()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ email: 'reader@example.test', emailConfirmed: true }),
      )
      .mockResolvedValueOnce(
        error === null
          ? new Response('invalid', { status: 503 })
          : Response.json({ error }, { status: 503 }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    const { password, button, form } = await fillDeletionForm(onDeleted)
    fireEvent.click(button)
    const message = (await screen.findByRole('alert')).textContent
    expect(message).toContain(
      unknown
        ? 'couldn’t confirm the deletion result'
        : 'couldn’t process the deletion',
    )
    expect(onDeleted).not.toHaveBeenCalled()
    expect(button.disabled).toBe(unknown)
    fireEvent.change(password, { target: { value: 'synthetic' } })
    await act(async () => {
      fireEvent.submit(form)
    })
    expect(fetchMock).toHaveBeenCalledTimes(unknown ? 2 : 3)
    expect(onDeleted).toHaveBeenCalledTimes(unknown ? 0 : 1)
  },
)

it('does not offer to cancel a sent or uncertain deletion', async () => {
  let finish!: (r: Response) => void
  const pending = new Promise<Response>((resolve) => {
    finish = resolve
  })
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ email: 'reader@example.test', emailConfirmed: true }),
    )
    .mockReturnValueOnce(pending)
  vi.stubGlobal('fetch', fetchMock)
  const onDeleted = vi.fn()
  const { password, button, form } = await fillDeletionForm(onDeleted)
  const cancel = screen.getByRole('button', { name: 'Cancel deletion' })
  act(() => {
    fireEvent.submit(form)
    fireEvent.click(cancel)
  })
  expect(screen.queryByRole('button', { name: 'Cancel deletion' })).toBeNull()
  expect(screen.queryByText(/Deletion form cleared/)).toBeNull()
  expect((password as HTMLInputElement).readOnly).toBe(true)
  expect((screen.getByRole('checkbox') as HTMLInputElement).disabled).toBe(true)
  await act(async () => {
    finish(new Response(null, { status: 502 }))
  })
  expect((await screen.findByRole('alert')).textContent).toMatch(
    /couldn.t confirm the deletion/i,
  )
  expect(screen.queryByRole('button', { name: 'Cancel deletion' })).toBeNull()
  expect(screen.queryByText(/Deletion form cleared/)).toBeNull()
  expect(button.disabled).toBe(true)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(onDeleted).not.toHaveBeenCalled()
})

it('blocks duplicate submits before a render and after a confirmed deletion', async () => {
  const onDeleted = vi.fn()
  let resolveDeletion!: (response: Response) => void
  const pending = new Promise<Response>((resolve) => {
    resolveDeletion = resolve
  })
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ email: 'reader@example.test', emailConfirmed: true }),
    )
    .mockReturnValueOnce(pending)
  vi.stubGlobal('fetch', fetchMock)
  const { password, button, form } = await fillDeletionForm(onDeleted)
  act(() => {
    fireEvent.submit(form)
    fireEvent.submit(form)
  })
  expect(button.disabled).toBe(true)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  await act(async () => {
    resolveDeletion(new Response(null, { status: 204 }))
  })
  expect(onDeleted).toHaveBeenCalledTimes(1)
  expect(button.disabled).toBe(true)
  fireEvent.change(password, { target: { value: 'synthetic' } })
  fireEvent.submit(form)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it.each([
  [
    'caller denial',
    { error: 'Unauthorized' },
    /sign out, then sign in again/i,
    true,
  ],
  [
    'password check',
    { error: 'Reauthentication failed' },
    /verify your current password/i,
    false,
  ],
  [
    'unrecognized reply',
    { error: 'unexpected synthetic error' },
    /couldn’t confirm the deletion result/i,
    true,
  ],
  ['malformed reply', null, /couldn’t confirm the deletion result/i, true],
] as const)(
  'gives the matching safe deletion guidance for a 401 %s',
  async (_label, body, guidance, locked) => {
    const onDeleted = vi.fn()
    const response =
      body === null
        ? new Response('not json', { status: 401 })
        : Response.json(body, { status: 401 })
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ email: 'reader@example.test', emailConfirmed: true }),
      )
      .mockResolvedValueOnce(response)
    vi.stubGlobal('fetch', fetchMock)
    const { password, button } = await fillDeletionForm(onDeleted)
    fireEvent.click(button)
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(guidance)
    expect(alert.textContent).not.toContain('unexpected synthetic error')
    expect((password as HTMLInputElement).value).toBe('')
    expect(button.disabled).toBe(locked)
    expect(fetchMock.mock.calls.map(([, init]) => init.method)).toEqual([
      'GET',
      'DELETE',
    ])
    expect(onDeleted).not.toHaveBeenCalled()
  },
)
