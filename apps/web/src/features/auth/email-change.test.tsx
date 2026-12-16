import { cleanup, render, screen, waitFor } from '@testing-library/react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, expect, it, vi } from 'vitest'
import { EmailChangeCallback } from './email-change'

afterEach(cleanup)

function mockClient() {
  const exchangeCodeForSession = vi
    .fn()
    .mockResolvedValue({ data: { user: { id: 'synthetic' } }, error: null })
  const verifyOtp = vi
    .fn()
    .mockResolvedValue({ data: { user: { id: 'synthetic' } }, error: null })
  const client = {
    auth: { exchangeCodeForSession, verifyOtp },
  } as unknown as SupabaseClient
  return { client, exchangeCodeForSession, verifyOtp }
}

it('passes the SDK flow identifier explicitly after stripping the callback URL', async () => {
  const { client, exchangeCodeForSession } = mockClient()
  const flowId = '0123456789abcdef0123456789abcdef'
  window.history.replaceState(
    null,
    '',
    `/auth/email-change?code=provider-code&sb_flow_id=${flowId}`,
  )
  render(<EmailChangeCallback client={client} />)
  await waitFor(() =>
    expect(exchangeCodeForSession).toHaveBeenCalledWith('provider-code', {
      flowId,
    }),
  )
  expect(window.location.search).toBe('')
})

it('exchanges a native PKCE callback and removes the sensitive URL immediately', async () => {
  const { client, exchangeCodeForSession } = mockClient()
  window.history.replaceState(
    { key: 'router' },
    '',
    '/auth/email-change?code=provider-code',
  )
  render(<EmailChangeCallback client={client} />)
  expect(window.location.search).toBe('')
  expect(window.history.state).toEqual({ key: 'router' })
  expect(await screen.findByText(/Email change confirmed/)).toBeTruthy()
  expect(exchangeCodeForSession).toHaveBeenCalledWith('provider-code')
})

it('accepts only a specifically typed email-change token hash', async () => {
  const { client, verifyOtp } = mockClient()
  window.history.replaceState(
    null,
    '',
    '/auth/email-change?token_hash=opaque-token&type=email_change',
  )
  render(<EmailChangeCallback client={client} />)
  await waitFor(() =>
    expect(verifyOtp).toHaveBeenCalledWith({
      token_hash: 'opaque-token',
      type: 'email_change',
    }),
  )
  expect(await screen.findByText(/Email change confirmed/)).toBeTruthy()
  expect(window.location.search).toBe('')
})

it.each([
  '/auth/email-change',
  '/auth/email-change?code=a&sb_flow_id=',
  '/auth/email-change?code=a&sb_flow_id=&sb_flow_id=validflowid',
  '/auth/email-change?code=a&next=%2Faccount',
  '/auth/email-change?token_hash=abc&type=recovery',
  '/auth/email-change#access_token=secret',
])('rejects malformed or unrelated callback state: %s', async (path) => {
  const { client, exchangeCodeForSession, verifyOtp } = mockClient()
  window.history.replaceState(null, '', path)
  render(<EmailChangeCallback client={client} />)
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(exchangeCodeForSession).not.toHaveBeenCalled()
  expect(verifyOtp).not.toHaveBeenCalled()
  expect(window.location.search).toBe('')
  expect(window.location.hash).toBe('')
})

it('provides neutral guidance for the provider first-confirmation redirect', async () => {
  const { client, exchangeCodeForSession, verifyOtp } = mockClient()
  window.history.replaceState(
    null,
    '',
    '/auth/email-change?message=Confirmation+link+accepted.+Please+proceed+to+confirm+link+sent+to+the+other+email#message=Confirmation+link+accepted.+Please+proceed+to+confirm+link+sent+to+the+other+email&sb=',
  )
  render(<EmailChangeCallback client={client} />)
  expect(await screen.findByText(/check both email addresses/i)).toBeTruthy()
  expect(exchangeCodeForSession).not.toHaveBeenCalled()
  expect(verifyOtp).not.toHaveBeenCalled()
  expect(window.location.search + window.location.hash).toBe('')
})

it('shows invalid feedback when the provider rejects the callback', async () => {
  const { client, verifyOtp } = mockClient()
  verifyOtp.mockResolvedValue({
    data: { user: null },
    error: { message: 'private provider detail' },
  })
  window.history.replaceState(
    null,
    '',
    '/auth/email-change?token_hash=bad&type=email_change',
  )
  render(<EmailChangeCallback client={client} />)
  expect((await screen.findByRole('alert')).textContent).toContain(
    'request another email change',
  )
  expect(screen.queryByText('private provider detail')).toBeNull()
})
