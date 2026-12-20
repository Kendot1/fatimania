import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import { AuthLayout } from './auth-layout'

const passwordLengthError = 'Password must be at least 12 characters.'

export function Register({ client }: { client: SupabaseClient }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const invalidPassword = message === passwordLengthError
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (Array.from(password).length < 12) {
      setMessage(passwordLengthError)
      return
    }
    setPending(true)
    setMessage('')
    const responseError = await (async () => {
      try {
        const { error } = await client.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/confirm`,
          },
        })
        return Boolean(error)
      } catch {
        return true
      }
    })()
    setPassword('')
    setMessage(
      responseError
        ? 'We couldn’t complete that request. If registration can proceed, a confirmation message may be sent. Check your email or try again later.'
        : 'If registration can proceed, a confirmation message may be sent. Check your email or try again later.',
    )
    setPending(false)
  }
  return (
    <AuthLayout
      title="Join your community"
      description="Create your account to start finding collaborators. We’ll send an email to confirm your address."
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
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="auth-field">
          Password
          <input
            type="password"
            name="password"
            required
            minLength={12}
            aria-invalid={invalidPassword || undefined}
            aria-describedby={
              invalidPassword ? 'password-help password-error' : 'password-help'
            }
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              if (invalidPassword) setMessage('')
            }}
          />
        </label>
        <p className="auth-inline-note" id="password-help">
          At least 12 characters. Email verification does not confirm student
          eligibility.
        </p>
        <button className="auth-button" disabled={pending} type="submit">
          {pending ? 'Please wait…' : 'Create account'}
        </button>
        {message && (
          <p
            className={
              invalidPassword
                ? 'auth-message auth-message-error'
                : 'auth-message'
            }
            id={invalidPassword ? 'password-error' : undefined}
            role="status"
          >
            {message}
          </p>
        )}
      </form>
      <nav className="auth-links" aria-label="Account options">
        <a className="auth-link" href="/sign-in">
          Already have an account? Sign in
        </a>
      </nav>
    </AuthLayout>
  )
}
