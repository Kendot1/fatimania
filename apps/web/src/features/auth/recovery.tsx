import type { SupabaseClient } from '@supabase/supabase-js'
import { useRef, useState, type FormEvent } from 'react'
import {
  discardEmailLinkSession,
  exchangeEmailLink,
  useEmailLinkCode,
} from './email-link'
import { AuthLayout } from './auth-layout'

const recoveryPending = 'Requesting recovery…'
const recoveryAcknowledgement =
  'If recovery is available, a message may be sent. Check your email or try again later.'

export function ForgotPassword({ client }: { client: SupabaseClient }) {
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [acknowledgedEmail, setAcknowledgedEmail] = useState<string | null>(
    null,
  )
  const acknowledged = acknowledgedEmail === email
  async function submit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setAcknowledgedEmail(null)
    try {
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (error) throw error
    } catch {
      /* Do not reveal account existence. */
    }
    setAcknowledgedEmail(email)
    setPending(false)
  }
  return (
    <AuthLayout
      title="Recover your password"
      description="We’ll send a secure recovery link if one is available for your account."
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
            onChange={(e) => {
              setEmail(e.target.value)
              setAcknowledgedEmail(null)
            }}
          />
        </label>
        <button className="auth-button" disabled={pending} type="submit">
          {pending ? recoveryPending : 'Request recovery'}
        </button>
        <p className={acknowledged ? 'auth-message' : 'sr-only'} role="status">
          {pending
            ? recoveryPending
            : acknowledged
              ? recoveryAcknowledgement
              : ''}
        </p>
      </form>
      <nav className="auth-links" aria-label="Account options">
        <a className="auth-link" href="/sign-in">
          Back to sign in
        </a>
      </nav>
    </AuthLayout>
  )
}

export function ResetPassword({ client }: { client: SupabaseClient }) {
  const [code, flowId, setCode] = useEmailLinkCode()
  const [password, setPassword] = useState('')
  const [state, setState] = useState<
    'ready' | 'pending' | 'invalid' | 'failed' | 'done'
  >(code ? 'ready' : 'invalid')
  const [tooShort, setTooShort] = useState(false)
  const passwordInput = useRef<HTMLInputElement>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!code || state !== 'ready') return
    if (Array.from(password).length < 12) {
      setTooShort(true)
      passwordInput.current?.focus()
      return
    }
    setState('pending')
    setCode(null)
    setPassword('')
    if (!(await exchangeEmailLink(client, 'recovery', code, flowId))) {
      setState('invalid')
      return
    }

    let changed = false
    try {
      const { data, error } = await client.auth.updateUser({ password })
      changed = !error && Boolean(data.user)
    } catch {
      // A lost response does not establish whether the password changed.
    } finally {
      await discardEmailLinkSession(client)
    }
    setState(changed ? 'done' : 'failed')
  }

  return (
    <AuthLayout
      title="Choose a new password"
      compact
      description="Set a new password to secure your account."
    >
      <div className="auth-form">
        {state === 'ready' && (
          <form onSubmit={submit} className="auth-form">
            <label className="auth-field">
              New password
              <input
                type="password"
                name="password"
                required
                autoComplete="new-password"
                ref={passwordInput}
                aria-invalid={tooShort || undefined}
                aria-describedby={`reset-password-help${tooShort ? ' reset-password-error' : ''}`}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  setTooShort(false)
                }}
              />
            </label>
            <p className="auth-inline-note" id="reset-password-help">
              Use at least 12 characters.
            </p>
            {tooShort && (
              <p
                className="auth-message"
                id="reset-password-error"
                role="alert"
              >
                Enter at least 12 characters before continuing.
              </p>
            )}
            <button className="auth-button" type="submit">
              Set new password
            </button>
          </form>
        )}
        {state === 'pending' && (
          <p className="auth-message" role="status">
            Changing your password…
          </p>
        )}
        {state === 'done' && (
          <p className="auth-message" role="status">
            Password changed. Sign in with your new password.
          </p>
        )}
        {state === 'invalid' && (
          <p className="auth-message" role="alert">
            We couldn’t verify this link. Request a new recovery link.
          </p>
        )}
        {state === 'failed' && (
          <p className="auth-message" role="alert">
            We couldn’t confirm the password change. Try signing in with your
            new password, or request a new recovery link.
          </p>
        )}
      </div>
      <nav aria-label="Password recovery" className="auth-links">
        <a className="auth-link" href="/sign-in">
          Sign in
        </a>
        {state !== 'done' && state !== 'pending' && (
          <a className="auth-link" href="/forgot-password">
            Request a new recovery link
          </a>
        )}
      </nav>
    </AuthLayout>
  )
}
