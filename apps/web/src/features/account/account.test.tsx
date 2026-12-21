import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import type { Session } from '@supabase/supabase-js'
import { Account } from './account'

const session = { access_token: 'test-token' } as Session
const fetchMock = vi.fn()
const onDeleted = vi.fn()
afterEach(() => cleanup())
beforeEach(() => {
  fetchMock.mockReset()
  onDeleted.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

it('loads account details without showing an idle failure', async () => {
  fetchMock.mockResolvedValueOnce({
    ok: true,
    json: async () => ({ email: 'old@example.test', emailConfirmed: true }),
  })
  render(<Account session={session} onDeleted={onDeleted} />)
  expect(await screen.findByText('Email: old@example.test')).toBeTruthy()
  expect(screen.queryByLabelText('New email')).toBeNull()
  expect(screen.queryByText(/couldn’t process/)).toBeNull()
})

it('requires explicit deletion confirmation and treats only 204 as confirmed deletion', async () => {
  fetchMock
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        email: 'person@example.test',
        emailConfirmed: true,
      }),
    })
    .mockResolvedValueOnce({ status: 204 })
  render(<Account session={session} onDeleted={onDeleted} />)
  await screen.findByText('Email: person@example.test')
  const button = screen.getAllByRole('button', { name: 'Delete my account' })[0]
  expect((button as HTMLButtonElement).disabled).toBe(true)
  const confirmBox = screen.getAllByLabelText(
    /I understand this permanently/,
  )[0]
  fireEvent.click(confirmBox)
  fireEvent.change(screen.getByLabelText('Current password'), {
    target: { value: 'current-password' },
  })
  fireEvent.click(button)
  await waitFor(() => expect(onDeleted).toHaveBeenCalledOnce())
  expect(fetchMock.mock.calls[1][0]).toBe('/api/v1/account')
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
    currentPassword: 'current-password',
    confirmDeletion: true,
  })
})

it('does not report success when deletion response is lost', async () => {
  fetchMock
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        email: 'person@example.test',
        emailConfirmed: true,
      }),
    })
    .mockRejectedValueOnce(new Error('network'))
  render(<Account session={session} onDeleted={onDeleted} />)
  await screen.findByText('Email: person@example.test')
  const confirmBox = screen.getAllByLabelText(
    /I understand this permanently/,
  )[0]
  fireEvent.click(confirmBox)
  fireEvent.change(screen.getByLabelText('Current password'), {
    target: { value: 'secret' },
  })
  fireEvent.click(
    screen.getAllByRole('button', { name: 'Delete my account' })[0],
  )
  expect(
    await screen.findByText(/couldn’t confirm the deletion result/),
  ).toBeTruthy()
  expect(onDeleted).not.toHaveBeenCalled()
})

const unreadableProfiles = [
  {
    label: 'string confirmation flag',
    body: { email: 'fixture@example.test', emailConfirmed: 'false' },
  },
  { label: 'missing flag', body: { email: 'fixture@example.test' } },
  { label: 'missing email', body: { emailConfirmed: false } },
  { label: 'blank email', body: { email: ' ', emailConfirmed: true } },
  { label: 'null body', body: null },
  { label: 'array body', body: [] },
]

it.each(unreadableProfiles)(
  'offers retry instead of displaying $label as account details',
  async ({ body }) => {
    fetchMock
      .mockResolvedValueOnce(Response.json(body))
      .mockResolvedValueOnce(
        Response.json({ email: 'valid@example.test', emailConfirmed: false }),
      )

    render(<Account session={session} onDeleted={onDeleted} />)

    expect((await screen.findByRole('alert')).textContent).toBe(
      'We couldn’t load your account details.',
    )
    expect(screen.queryByText(/^Email:/)).toBeNull()
    expect(screen.queryByText(/^Email confirmation:/)).toBeNull()

    fireEvent.click(
      screen.getByRole('button', { name: 'Retry account details' }),
    )
    expect(await screen.findByText('Email: valid@example.test')).toBeTruthy()
    expect(screen.getByText('Email confirmation: Not confirmed')).toBeTruthy()
    expect(
      fetchMock.mock.calls.map(([path, init]) => [path, init.method]),
    ).toEqual([
      ['/api/v1/account', 'GET'],
      ['/api/v1/account', 'GET'],
    ])
    expect(onDeleted).not.toHaveBeenCalled()
  },
)
