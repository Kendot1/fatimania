import {
  fireEvent,
  render,
  screen,
  waitFor,
  cleanup,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import { Account } from './account'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
const session = { access_token: 'synthetic-access-token' } as Session

it('announces loading then exposes account details and labeled deletion confirmation', async () => {
  let finish!: (response: Response) => void
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve
        }),
    ),
  )
  render(<Account session={session} onDeleted={vi.fn()} />)
  expect(screen.getByRole('status').textContent).toContain('Loading account')
  finish({
    ok: true,
    json: async () => ({ email: 'reader@example.test', emailConfirmed: true }),
  } as Response)
  await screen.findByText('Email confirmation: Confirmed')
  expect(
    (await screen.findByRole('region', { name: 'Account details' }))
      .textContent,
  ).toContain('Confirmed')
  expect(screen.getByLabelText('Current password')).toBeTruthy()
  const confirm = screen.getByRole('checkbox', {
    name: 'I understand this permanently deletes my account.',
  })
  const button = screen.getByRole('button', {
    name: 'Delete my account',
  }) as HTMLButtonElement
  expect(button.disabled).toBe(true)
  fireEvent.click(confirm)
  expect(button.disabled).toBe(false)
})

it('surfaces account-load failure and deletion failure as alerts', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ ok: false })
    .mockResolvedValueOnce({ status: 400 })
  vi.stubGlobal('fetch', fetchMock)
  const onDeleted = vi.fn()
  render(<Account session={session} onDeleted={onDeleted} />)
  expect((await screen.findByRole('alert')).textContent).toContain(
    'couldn’t load your account',
  )
  fireEvent.change(screen.getByLabelText('Current password'), {
    target: { value: 'password' },
  })
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.submit(screen.getByLabelText('Current password').closest('form')!)
  await waitFor(() =>
    expect(screen.getAllByRole('alert').at(-1)?.textContent).toContain(
      'couldn’t process the deletion',
    ),
  )
  expect(onDeleted).not.toHaveBeenCalled()
})

it('reports uncertain deletion without implying success and confirms success only after 204', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        email: 'reader@example.test',
        emailConfirmed: false,
      }),
    })
    .mockRejectedValueOnce(new Error('network'))
  vi.stubGlobal('fetch', fetchMock)
  const onDeleted = vi.fn()
  render(<Account session={session} onDeleted={onDeleted} />)
  await screen.findByText('Email confirmation: Not confirmed')
  fireEvent.change(screen.getByLabelText('Current password'), {
    target: { value: 'password' },
  })
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.submit(screen.getByLabelText('Current password').closest('form')!)
  expect((await screen.findByRole('alert')).textContent).toContain(
    'couldn’t confirm the deletion result',
  )
  expect(onDeleted).not.toHaveBeenCalled()
})

it('lets the member retry account details in place and keeps focus in that section', async () => {
  let finishRetry!: (result: Response) => void
  const retryResult = new Promise<Response>((resolve) => {
    finishRetry = resolve
  })
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockReturnValueOnce(retryResult)
  vi.stubGlobal('fetch', fetchMock)
  const onDeleted = vi.fn()
  render(<Account session={session} onDeleted={onDeleted} />)

  expect((await screen.findByRole('alert')).textContent).toContain(
    'couldn’t load your account',
  )
  const retry = screen.getByRole('button', { name: 'Retry account details' })
  retry.focus()
  fireEvent.click(retry)
  const heading = screen.getByRole('heading', { name: 'Account details' })
  expect(document.activeElement).toBe(heading)
  expect(screen.getByRole('status').textContent).toContain('Loading account')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(
    screen.queryByRole('button', { name: 'Retry account details' }),
  ).toBeNull()
  expect(
    fetchMock.mock.calls.map(([path, request]) => [path, request.method]),
  ).toEqual([
    ['/api/v1/account', 'GET'],
    ['/api/v1/account', 'GET'],
  ])

  finishRetry(
    Response.json({ email: 'reader@example.test', emailConfirmed: true }),
  )
  expect(await screen.findByText('Email: reader@example.test')).toBeTruthy()
  expect(document.activeElement).toBe(heading)
  expect(onDeleted).not.toHaveBeenCalled()
})
