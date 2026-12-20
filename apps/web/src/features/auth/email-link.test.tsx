import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterEach, expect, it, vi } from 'vitest'
import { ConfirmEmail } from './confirm-email'
import { ResetPassword } from './recovery'
import { createEmailLinkClients } from './email-link'

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  localStorage.clear()
  vi.unstubAllGlobals()
})

function provider() {
  const exchangeCodeForSession = vi.fn().mockResolvedValue({
    data: { session: { access_token: 'test' } },
    error: null,
  })
  const getClaims = vi.fn().mockResolvedValue({
    data: { claims: { amr: [{ method: 'recovery' }] } },
    error: null,
  })
  const updateUser = vi
    .fn()
    .mockResolvedValue({ data: { user: { id: 'synthetic' } }, error: null })
  const signOut = vi.fn().mockResolvedValue({ error: null })
  return {
    client: {
      auth: { exchangeCodeForSession, getClaims, updateUser, signOut },
    } as unknown as SupabaseClient,
    exchangeCodeForSession,
    getClaims,
    updateUser,
    signOut,
  }
}

it('clears the native signup callback URL before explicitly completing it without staying signed in', async () => {
  const { client, exchangeCodeForSession, getClaims, signOut } = provider()
  getClaims.mockResolvedValue({
    data: { claims: { amr: [{ method: 'email/signup' }] } },
    error: null,
  })
  window.history.replaceState(
    { key: 'router' },
    '',
    '/auth/confirm?code=provider-code',
  )
  render(<ConfirmEmail client={client} />)
  expect(window.location.search).toBe('')
  expect(window.history.state).toEqual({ key: 'router' })
  expect(exchangeCodeForSession).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Continue to sign in' }))
  expect(
    await screen.findByText('Email confirmed. You can now sign in.'),
  ).toBeTruthy()
  expect(exchangeCodeForSession).toHaveBeenCalledWith('provider-code')
  expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
})

it.each([
  '',
  '?code=one&code=two',
  '?code=one&error_code=otp_expired',
  '?code=one&type=signup',
  '#access_token=existing-session&refresh_token=bearer&type=recovery',
  '#error=access_denied&error_description=private-details',
])(
  'rejects an unsupported recovery callback (%s) without exchanging or updating',
  (suffix) => {
    const { client, exchangeCodeForSession, updateUser } = provider()
    window.history.replaceState(null, '', `/reset-password${suffix}`)
    render(<ResetPassword client={client} />)
    expect(window.location.href).not.toMatch(/[?#]/)
    expect(screen.getByRole('alert').textContent).not.toContain(
      'private-details',
    )
    expect(
      screen
        .getByRole('link', { name: 'Request a new recovery link' })
        .getAttribute('href'),
    ).toBe('/forgot-password')
    expect(screen.queryByLabelText('New password')).toBeNull()
    expect(exchangeCodeForSession).not.toHaveBeenCalled()
    expect(updateUser).not.toHaveBeenCalled()
  },
)

it('exchanges the recovery code only when an acceptable password is submitted', async () => {
  const { client, exchangeCodeForSession, updateUser, signOut } = provider()
  window.history.replaceState(null, '', '/reset-password?code=recovery-code')
  render(<ResetPassword client={client} />)
  const password = screen.getByLabelText('New password')
  fireEvent.change(password, { target: { value: 'elevenchars' } })
  const submit = screen.getByRole('button', { name: 'Set new password' })
  submit.focus()
  fireEvent.click(submit)
  expect.soft(document.activeElement).toBe(password)
  expect.soft(password.getAttribute('aria-invalid')).toBe('true')
  expect(password.getAttribute('aria-describedby')?.split(' ')).toContain(
    screen.getByRole('alert').id,
  )
  expect(exchangeCodeForSession).not.toHaveBeenCalled()
  fireEvent.change(password, { target: { value: 'abcdefghijkl' } })
  expect(password.getAttribute('aria-invalid')).toBeNull()
  expect(password.getAttribute('aria-describedby')).toBe('reset-password-help')
  expect(screen.queryByRole('alert')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Set new password' }))
  expect(
    (
      await screen.findByText(
        'Password changed. Sign in with your new password.',
      )
    ).textContent,
  ).toBeTruthy()
  expect(exchangeCodeForSession).toHaveBeenCalledWith('recovery-code')
  expect(updateUser).toHaveBeenCalledWith({ password: 'abcdefghijkl' })
  expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
})

it('does not update a password when the code was rejected or consumed', async () => {
  const { client, exchangeCodeForSession, updateUser } = provider()
  exchangeCodeForSession.mockResolvedValue({
    data: { session: null },
    error: new Error('private provider detail'),
  })
  window.history.replaceState(null, '', '/reset-password?code=replayed-code')
  render(<ResetPassword client={client} />)
  fireEvent.change(screen.getByLabelText('New password'), {
    target: { value: 'abcdefghijkl' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Set new password' }))
  expect((await screen.findByRole('alert')).textContent).toContain(
    'new recovery link',
  )
  expect(screen.queryByText('private provider detail')).toBeNull()
  expect(updateUser).not.toHaveBeenCalled()
})

it('discards an exchanged session with a non-recovery authentication method', async () => {
  const { client, getClaims, updateUser, signOut } = provider()
  getClaims.mockResolvedValue({
    data: { claims: { amr: [{ method: 'otp' }] } },
    error: null,
  })
  window.history.replaceState(null, '', '/reset-password?code=wrong-purpose')
  render(<ResetPassword client={client} />)
  fireEvent.change(screen.getByLabelText('New password'), {
    target: { value: 'abcdefghijkl' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Set new password' }))
  expect((await screen.findByRole('alert')).textContent).toContain(
    'new recovery link',
  )
  expect(updateUser).not.toHaveBeenCalled()
  expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
})

it('binds the real SDK verifier to the issuing purpose across clients', async () => {
  vi.stubGlobal('BroadcastChannel', undefined)
  const fetch = vi.fn(async (_input: string, init?: RequestInit) => {
    expect(JSON.parse(String(init?.body)).code_challenge).toEqual(
      expect.any(String),
    )
    return Response.json({})
  })
  vi.stubGlobal('fetch', fetch)
  const origin = 'https://synthetic.example'
  const key = 'test-public-key'
  const app = createClient(origin, key, {
    auth: { detectSessionInUrl: false, persistSession: false },
  })
  const first = createEmailLinkClients(origin, key)
  expect(
    (await first.recovery.auth.resetPasswordForEmail('synthetic@example.com'))
      .error,
  ).toBeNull()
  const second = createEmailLinkClients(origin, key)
  expect(
    (await second.signup.auth.exchangeCodeForSession('foreign')).error?.code,
  ).toBe('pkce_code_verifier_not_found')
  expect((await app.auth.getSession()).data.session).toBeNull()
  expect(fetch).toHaveBeenCalledOnce()
})
