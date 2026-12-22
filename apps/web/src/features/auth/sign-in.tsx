import type { SupabaseClient } from '@supabase/supabase-js'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { AuthLayout } from './auth-layout'

const resendEmailError = 'Enter a valid email address first.'
const pendingLabels = {
  'sign-in': 'Signing in…',
  resend: 'Requesting confirmation…',
}
type PendingAction = keyof typeof pendingLabels

export function SignIn({
  client,
  signupClient,
  onSignedIn,
  accountDeleted = false,
}: {
  client: SupabaseClient
  signupClient: SupabaseClient
  onSignedIn?: () => void
  accountDeleted?: boolean
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState<PendingAction | null>(null)
  const [message, setMessage] = useState('')
  // A resend response belongs to the submitted address until the next edit.
  const resendFeedbackFor = useRef<string | null>(null)
  // Guard both operations before React renders the disabled controls.
  const inFlight = useRef(false)
  const emailField = useRef<HTMLInputElement>(null)
  const invalidEmail = message === resendEmailError
  useLayoutEffect(() => {
    // Let the error and its field description commit before moving focus.
    if (invalidEmail) emailField.current?.focus()
  }, [invalidEmail])
  const pendingText = pending ? pendingLabels[pending] : ''
  const deletionStatus = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (accountDeleted) deletionStatus.current?.focus()
  }, [accountDeleted])

  function updatePending(action: PendingAction | null) {
    inFlight.current = action !== null
    setPending(action)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (inFlight.current) return
    updatePending('sign-in')
    resendFeedbackFor.current = null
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
      updatePending(null)
      setPassword('')
    }
  }
  async function resend() {
    if (inFlight.current) return
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (invalidEmail)
        emailField.current?.focus() // Repeated validation: the description already exists.
      else setMessage(resendEmailError)
      return
    }
    updatePending('resend')
    setMessage('')
    resendFeedbackFor.current = email
    function showOutcome(text: string) {
      if (resendFeedbackFor.current === email) setMessage(text)
    }
    try {
      const { error } = await signupClient.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
      })
      if (error) throw error
      showOutcome(
        'If confirmation is needed, a message may be sent. Please try again later if needed.',
      )
    } catch {
      showOutcome(
        'We couldn’t complete that request. If confirmation is needed, a message may be sent. Please try again later.',
      )
    } finally {
      updatePending(null)
    }
  }
  return (
    <AuthLayout
      title="Sign in"
      heading="Sign in to Fatimania"
      description={
        accountDeleted
          ? 'You’re signed out. You can sign in with another account.'
          : 'Welcome back. Sign in to pick up where you left off.'
      }
    >
      <form onSubmit={submit} className="auth-form">
        {accountDeleted && (
          <p
            ref={deletionStatus}
            className="auth-message"
            role="status"
            tabIndex={-1}
          >
            Your account was permanently deleted.
          </p>
        )}
        <label className="auth-field">
          Email
          <input
            ref={emailField}
            type="email"
            name="email"
            spellCheck={false}
            required
            autoComplete="email"
            readOnly={pending !== null}
            aria-invalid={invalidEmail || undefined}
            aria-describedby={invalidEmail ? 'resend-email-error' : undefined}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (invalidEmail || resendFeedbackFor.current !== null) {
                resendFeedbackFor.current = null
                setMessage('')
              }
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
            readOnly={pending === 'sign-in'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button
          className="auth-button"
          disabled={pending !== null}
          type="submit"
        >
          {pending === 'sign-in' ? pendingText : 'Sign in'}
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
        disabled={pending !== null}
        type="button"
        onClick={() => void resend()}
      >
        {pending === 'resend' ? pendingText : 'Resend confirmation'}
      </button>
      <p className="sr-only" role="status">
        {pendingText}
      </p>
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
