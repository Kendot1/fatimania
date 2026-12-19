import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import { AuthLayout } from './auth-layout'

const resendEmailError = 'Enter a valid email address first.'

export function SignIn({
  client,
  signupClient,
  onSignedIn,
}: {
  client: SupabaseClient
  signupClient: SupabaseClient
  onSignedIn?: () => void
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const invalidEmail = message === resendEmailError
  async function submit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setMessage('')
    try {
      const { error } = await client.auth.signInWithPassword({
        email,
        password,
      })
      if (error)
        setMessage(
          'Unable to sign in. Check your details or request a confirmation message.',
        )
      else onSignedIn?.()
    } catch {
      setMessage(
        'Unable to sign in. Check your details or request a confirmation message.',
      )
    } finally {
      setPending(false)
      setPassword('')
    }
  }
  async function resend() {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setMessage(resendEmailError)
      return
    }
    setPending(true)
    try {
      const { error } = await signupClient.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
      })
      if (error) throw error
      setMessage(
        'If confirmation is needed, a message may be sent. Please try again later if needed.',
      )
    } catch {
      setMessage(
        'We couldn’t complete that request. If confirmation is needed, a message may be sent. Please try again later.',
      )
    }
    setPending(false)
  }
  return (
    <AuthLayout
      title="Sign in to Fatimania"
      description="Welcome back. Sign in to pick up where you left off."
    >
      <form onSubmit={submit} className="auth-form">
        <label className="auth-field">
          Email
          <input
            type="email"
            name="email"
            spellCheck={false}
            required
            autoComplete="email"
            aria-invalid={invalidEmail || undefined}
            aria-describedby={invalidEmail ? 'resend-email-error' : undefined}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (invalidEmail) setMessage('')
            }}
          />
        </label>
        <label className="auth-field">
          Password
          <input
            type="password"
            name="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button className="auth-button" disabled={pending} type="submit">
          {pending ? 'Please wait…' : 'Sign in'}
        </button>
        {message && (
          <p
            className="auth-message"
            id={invalidEmail ? 'resend-email-error' : undefined}
            role="alert"
          >
            {message}
          </p>
        )}
      </form>
      <nav className="auth-links" aria-label="Sign in options">
        <a className="auth-link" href="/register">
          Create account
        </a>
        <a className="auth-link" href="/forgot-password">
          Forgot password?
        </a>
      </nav>
      <button
        className="auth-button auth-button-secondary auth-resend"
        disabled={pending}
        type="button"
        onClick={() => void resend()}
      >
        Resend confirmation
      </button>
    </AuthLayout>
  )
}

export function SignOut({
  client,
  onSignedOut,
}: {
  client: SupabaseClient
  onSignedOut?: () => void
}) {
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  async function signOut() {
    setPending(true)
    setMessage('')
    try {
      const { error } = await client.auth.signOut({ scope: 'local' })
      if (error) throw error
      onSignedOut?.()
    } catch {
      setMessage('Could not confirm sign out. Please try again.')
    } finally {
      setPending(false)
    }
  }
  return (
    <div className="account-page">
      <button
        className="auth-button auth-button-secondary"
        disabled={pending}
        onClick={() => void signOut()}
      >
        {pending ? 'Signing out…' : 'Sign out'}
      </button>
      {message && (
        <p className="auth-message" role="alert">
          {message}
        </p>
      )}
    </div>
  )
}
