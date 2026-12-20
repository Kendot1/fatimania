import type { Session } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import type { createEmailChangeClient } from '../auth/email-change-client'

export function EmailChange({
  session,
  adapter,
}: {
  session: Session
  adapter: ReturnType<typeof createEmailChangeClient>
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [state, setState] = useState<
    'idle' | 'pending' | 'accepted' | 'failed' | 'unknown'
  >('idle')
  async function submit(event: FormEvent) {
    event.preventDefault()
    setState('pending')
    try {
      setState(await adapter.request(session, email, password))
    } catch {
      setState('unknown')
    } finally {
      setPassword('')
    }
  }
  return (
    <section aria-labelledby="email-change-title" className="space-y-3">
      <h2 id="email-change-title">Change email</h2>
      <p>
        Confirm the change using messages sent to both your current and new
        addresses.
      </p>
      <form onSubmit={submit} className="grid gap-3">
        <label>
          New email
          <input
            className="min-h-11 w-full border p-2"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Current password
          <input
            className="min-h-11 w-full border p-2"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button
          type="submit"
          className="min-h-11"
          disabled={state === 'pending'}
        >
          {state === 'pending' ? 'Submitting…' : 'Request email change'}
        </button>
      </form>
      {state === 'accepted' && (
        <p role="status">
          If the request can proceed, confirmation messages may be sent. Check
          both addresses.
        </p>
      )}
      {state === 'failed' && (
        <p role="alert">
          Couldn’t process your request. Check your details and try again.
        </p>
      )}
      {state === 'unknown' && (
        <p role="alert">
          Couldn’t confirm the result. Check both inboxes and your account
          before retrying.
        </p>
      )}
    </section>
  )
}
