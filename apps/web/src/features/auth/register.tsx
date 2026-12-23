import type { SupabaseClient } from '@supabase/supabase-js'
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { AuthLayout } from './auth-layout'

const passwordLengthError = 'Password must be at least 12 characters.'
const pendingAnnouncement = 'Submitting registration…'
const registrationResult =
  'If registration can proceed, a confirmation message may be sent. Check your email or try again later.'
const registrationUnconfirmed = `We couldn’t confirm the request. ${registrationResult}`

export function Register({ client }: { client: SupabaseClient }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const inFlight = useRef(false)
  const passwordField = useRef<HTMLInputElement>(null)
  const invalidPassword = message === passwordLengthError
  useLayoutEffect(() => {
    // Commit the error description before moving focus to its field.
    if (invalidPassword) passwordField.current?.focus()
  }, [invalidPassword])
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (inFlight.current) return
    if (Array.from(password).length < 12) {
      if (invalidPassword) passwordField.current?.focus()
      else setMessage(passwordLengthError)
      return
    }
    inFlight.current = true
    setPending(true)
    setMessage('')
    try {
      const { error } = await client.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/confirm`,
        },
      })
      setMessage(error ? registrationUnconfirmed : registrationResult)
    } catch {
      setMessage(registrationUnconfirmed)
    } finally {
      setPassword('')
      inFlight.current = false
      setPending(false)
    }
  }
  return (
    <AuthLayout
      title="Create account"
      heading="Join your community"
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
            readOnly={pending}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (
                message === registrationResult ||
                message === registrationUnconfirmed
              )
                setMessage('')
            }}
          />
        </label>
        <label className="auth-field">
          Password
          <input
            ref={passwordField}
            type="password"
            name="password"
            required
            minLength={12}
            aria-invalid={invalidPassword || undefined}
            aria-describedby={
              invalidPassword ? 'password-help password-error' : 'password-help'
            }
            autoComplete="new-password"
            readOnly={pending}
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
          {pending ? pendingAnnouncement : 'Create account'}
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
      <p className="sr-only" aria-live="polite">
        {pending ? pendingAnnouncement : ''}
      </p>
      <nav className="auth-links" aria-label="Account options">
        <a className="auth-link" href="/sign-in">
          Already have an account? Sign in
        </a>
      </nav>
    </AuthLayout>
  )
}
