import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
  exchangeCodeForSession: vi
    .fn()
    .mockResolvedValue({ data: { session: {} }, error: null }),
  getClaims: vi.fn(),
  getSession: vi
    .fn()
    .mockResolvedValue({ data: { session: null }, error: null }),
  onAuthStateChange: vi.fn(() => ({
    data: { subscription: { unsubscribe: vi.fn() } },
  })),
  signOut: vi.fn().mockResolvedValue({ error: null }),
  updateUser: vi.fn().mockResolvedValue({ data: { user: {} }, error: null }),
  verifyOtp: vi.fn(),
}))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth }),
}))

async function renderAppAt(path: string) {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://held-email.invalid')
  vi.stubEnv(
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    'sb_publishable_12345678901234567890',
  )
  window.history.replaceState(null, '', path)
  const { default: App } = await import('./App')
  render(<App />)
}

afterEach(() => {
  cleanup()
  vi.resetModules()
  vi.clearAllMocks()
  auth.getClaims.mockReset()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

it.each([
  '/auth/email-change?code=callback-fixture&sb_flow_id=fixture-flow#sb=',
  '/auth/email-change?token_hash=callback-fixture&type=email_change',
  '/auth/email-change?code=callback-fixture#notice=fragment-fixture',
])(
  'keeps the held email callback inert in the ordinary App: %s',
  async (path) => {
    const request = vi.fn()
    vi.stubGlobal('fetch', request)

    await renderAppAt(path)

    expect(
      await screen.findByRole('heading', { name: /sign in to fatimania/i }),
    ).toBeTruthy()
    expect(window.location.pathname).toBe('/sign-in')
    expect(window.location.search).toBe('')
    expect(window.location.hash).toBe('')
    const callbackState = /callback-fixture|fixture-flow|fragment-fixture/
    expect(document.body.textContent).not.toMatch(callbackState)
    expect(JSON.stringify(window.history.state)).not.toMatch(callbackState)
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled()
    expect(auth.verifyOtp).not.toHaveBeenCalled()
    expect(auth.updateUser).not.toHaveBeenCalled()
    expect(auth.signOut).not.toHaveBeenCalled()
    expect(request).not.toHaveBeenCalled()
  },
)

it('still completes an ordinary signup confirmation', async () => {
  auth.getClaims.mockResolvedValueOnce({
    data: { claims: { amr: [{ method: 'email/signup' }] } },
    error: null,
  })

  await renderAppAt('/auth/confirm?code=signup-fixture')
  fireEvent.click(
    await screen.findByRole('button', { name: 'Continue to sign in' }),
  )

  expect(await screen.findByText(/email confirmed/i)).toBeTruthy()
  expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('signup-fixture')
})

it('still completes an ordinary password recovery', async () => {
  auth.getClaims.mockResolvedValueOnce({
    data: { claims: { amr: [{ method: 'recovery' }] } },
    error: null,
  })
  const password = 'x'.repeat(12)

  await renderAppAt('/reset-password?code=recovery-fixture')
  fireEvent.change(await screen.findByLabelText('New password'), {
    target: { value: password },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Set new password' }))

  expect(await screen.findByText(/password changed/i)).toBeTruthy()
  expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('recovery-fixture')
  expect(auth.updateUser).toHaveBeenCalledWith({ password })
})
