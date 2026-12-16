import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import {
  discardEmailLinkSession,
  exchangeEmailLink,
  useEmailLinkCode,
} from './email-link'

export function ConfirmEmail({ client }: { client: SupabaseClient }) {
  const [code, setCode] = useEmailLinkCode()
  const [state, setState] = useState<
    'ready' | 'pending' | 'confirmed' | 'invalid'
  >(code ? 'ready' : 'invalid')

  async function complete() {
    if (!code || state !== 'ready') return
    setState('pending')
    setCode(null)
    const confirmed = await exchangeEmailLink(client, 'signup', code)
    if (confirmed) await discardEmailLinkSession(client)
    setState(confirmed ? 'confirmed' : 'invalid')
  }

  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1>Confirm your email</h1>
      {state === 'ready' && (
        <button
          className="min-h-11"
          type="button"
          onClick={() => void complete()}
        >
          Continue to sign in
        </button>
      )}
      {state === 'pending' && (
        <p role="status">Checking your confirmation link…</p>
      )}
      {state === 'confirmed' && (
        <p role="status">Email confirmed. You can now sign in.</p>
      )}
      {state === 'invalid' && (
        <p role="alert">
          We couldn’t verify this confirmation link. Sign in if you already
          confirmed your email, or request another message.
        </p>
      )}
      <a
        className="inline-flex min-h-11 items-center underline"
        href="/sign-in"
      >
        {state === 'invalid' ? 'Sign in or resend confirmation' : 'Sign in'}
      </a>
    </main>
  )
}
