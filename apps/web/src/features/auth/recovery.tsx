import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import {
  discardEmailLinkSession,
  exchangeEmailLink,
  useEmailLinkCode,
} from './email-link'

export function ForgotPassword({ client }: { client: SupabaseClient }) {
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setMessage('')
    try {
      await client.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })
    } catch {
      /* Do not reveal account existence. */
    }
    setMessage(
      'If recovery is available, a message may be sent. Check your email or try again later.',
    )
    setPending(false)
  }
  return (
    <main className="mx-auto max-w-md p-6">
      <h1>Recover your password</h1>
      <form onSubmit={submit} className="grid gap-4">
        <label>
          Email
          <input
            className="block w-full border p-2"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <button disabled={pending} type="submit">
          {pending ? 'Please wait…' : 'Request recovery'}
        </button>
        {message && <p role="status">{message}</p>}
      </form>
      <a href="/sign-in">Back to sign in</a>
    </main>
  )
}

export function ResetPassword({ client }: { client: SupabaseClient }) {
  const [code, setCode] = useEmailLinkCode()
  const [password, setPassword] = useState('')
  const [state, setState] = useState<
    'ready' | 'pending' | 'invalid' | 'failed' | 'done'
  >(code ? 'ready' : 'invalid')
  const [tooShort, setTooShort] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!code || state !== 'ready') return
    if (Array.from(password).length < 12) {
      setTooShort(true)
      return
    }
    setState('pending')
    setCode(null)
    setPassword('')
    if (!(await exchangeEmailLink(client, 'recovery', code))) {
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
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1>Reset your password</h1>
      {state === 'ready' && (
        <form onSubmit={submit} className="grid gap-4">
          <label>
            New password
            <input
              className="block min-h-11 w-full border p-2"
              type="password"
              required
              autoComplete="new-password"
              aria-describedby="reset-password-help"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setTooShort(false)
              }}
            />
          </label>
          <p id="reset-password-help">Use at least 12 characters.</p>
          {tooShort && (
            <p role="alert">Enter at least 12 characters before continuing.</p>
          )}
          <button className="min-h-11" type="submit">
            Set new password
          </button>
        </form>
      )}
      {state === 'pending' && <p role="status">Changing your password…</p>}
      {state === 'done' && (
        <p role="status">Password changed. Sign in with your new password.</p>
      )}
      {state === 'invalid' && (
        <p role="alert">
          We couldn’t verify this link. Request a new recovery link.
        </p>
      )}
      {state === 'failed' && (
        <p role="alert">
          We couldn’t confirm the password change. Try signing in with your new
          password, or request a new recovery link.
        </p>
      )}
      <nav aria-label="Password recovery" className="flex flex-wrap gap-x-4">
        <a
          className="inline-flex min-h-11 items-center underline"
          href="/sign-in"
        >
          Sign in
        </a>
        {state !== 'done' && state !== 'pending' && (
          <a
            className="inline-flex min-h-11 items-center underline"
            href="/forgot-password"
          >
            Request a new recovery link
          </a>
        )}
      </nav>
    </main>
  )
}
