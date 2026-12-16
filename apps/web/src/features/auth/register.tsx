import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'

export function Register({ client }: { client: SupabaseClient }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (password.length < 12) {
      setMessage('Password must be at least 12 characters.')
      return
    }
    setPending(true)
    setMessage('')
    try {
      await client.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
      })
    } catch {
      /* Avoid revealing account existence. */
    }
    setPassword('')
    setMessage(
      'If registration can proceed, a confirmation message may be sent. Check your email or try again later.',
    )
    setPending(false)
  }
  return (
    <main className="mx-auto max-w-md p-6">
      <h1>Join Fatimania</h1>
      <p>
        Confirm your email to get started. This does not verify student
        eligibility.
      </p>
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
        <label>
          Password
          <input
            className="block w-full border p-2"
            type="password"
            required
            minLength={12}
            aria-describedby="password-help"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <p id="password-help">At least 12 characters.</p>
        <button disabled={pending} type="submit">
          {pending ? 'Please wait…' : 'Create account'}
        </button>
        {message && <p role="status">{message}</p>}
      </form>
      <a href="/sign-in">Sign in or resend confirmation</a>
    </main>
  )
}
