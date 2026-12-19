import {
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, expect, it, vi } from 'vitest'
import { ConfirmEmail } from './confirm-email'
import { useEmailLinkCode } from './email-link'
import { ResetPassword } from './recovery'

const code = 'fixture-code'
const flowId = 'fixture-flow-001'

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
})

function stubClient(method: 'email/signup' | 'recovery') {
  const auth = {
    exchangeCodeForSession: vi.fn().mockResolvedValue({
      data: { session: {} },
      error: null,
    }),
    getClaims: vi.fn().mockResolvedValue({
      data: { claims: { amr: [{ method }] } },
      error: null,
    }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    updateUser: vi.fn().mockResolvedValue({ data: { user: {} }, error: null }),
  }
  return { client: { auth } as unknown as SupabaseClient, auth }
}

it('confirms signup using the flow ID after the callback URL is cleared', async () => {
  const { client, auth } = stubClient('email/signup')
  window.history.replaceState(
    null,
    '',
    `/auth/confirm?sb_flow_id=${flowId}&code=${code}`,
  )
  render(<ConfirmEmail client={client} />)
  expect(window.location.search).toBe('')
  fireEvent.click(screen.getByRole('button', { name: 'Continue to sign in' }))
  await screen.findByText('Email confirmed. You can now sign in.')
  expect(auth.exchangeCodeForSession).toHaveBeenCalledWith(code, { flowId })
})

it('completes recovery using the flow ID after the callback URL is cleared', async () => {
  const { client, auth } = stubClient('recovery')
  window.history.replaceState(
    null,
    '',
    `/reset-password?code=${code}&sb_flow_id=${flowId}`,
  )
  render(<ResetPassword client={client} />)
  expect(window.location.search).toBe('')
  fireEvent.change(screen.getByLabelText('New password'), {
    target: { value: 'x'.repeat(12) },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Set new password' }))
  await screen.findByText('Password changed. Sign in with your new password.')
  expect(auth.exchangeCodeForSession).toHaveBeenCalledWith(code, { flowId })
})

it.each([
  'sb_flow_id=',
  'sb_flow_id=short',
  `sb_flow_id=${flowId}&sb_flow_id=${flowId}`,
  `sb_flow_id=${flowId}&extra=1`,
])('still rejects malformed or unexpected callback metadata: %s', (query) => {
  window.history.replaceState(null, '', `/reset-password?code=${code}&${query}`)
  const { result } = renderHook(() => useEmailLinkCode())
  expect(result.current[0]).toBeNull()
  expect(result.current[1]).toBeUndefined()
})
