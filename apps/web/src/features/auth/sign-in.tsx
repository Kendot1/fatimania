import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'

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
      setMessage('Enter a valid email address first.')
      return
    }
    setPending(true)
    try {
      await signupClient.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
      })
    } catch {
      /* Keep the response non-enumerating. */
    }
    setMessage(
      'If confirmation is needed, a message may be sent. Please try again later if needed.',
    )
    setPending(false)
  }
  return (
    <main className="mx-auto max-w-md p-6">
      <h1>Sign in to Fatimania</h1>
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
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button disabled={pending} type="submit">
          {pending ? 'Please wait…' : 'Sign in'}
        </button>
        <button disabled={pending} type="button" onClick={() => void resend()}>
          Resend confirmation
        </button>
        {message && <p role="alert">{message}</p>}
      </form>
      <nav>
        <a href="/register">Create account</a> ·{' '}
        <a href="/forgot-password">Forgot password?</a>
      </nav>
    </main>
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
    <div>
      <button disabled={pending} onClick={() => void signOut()}>
        {pending ? 'Signing out…' : 'Sign out'}
      </button>
      {message && <p role="alert">{message}</p>}
    </div>
  )
}
