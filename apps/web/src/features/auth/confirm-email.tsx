import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import {
  discardEmailLinkSession,
  exchangeEmailLink,
  useEmailLinkCode,
} from './email-link'
import { AuthLayout } from './auth-layout'

export function ConfirmEmail({ client }: { client: SupabaseClient }) {
  const [code, flowId, setCode] = useEmailLinkCode('signup')
  const [state, setState] = useState<
    'ready' | 'pending' | 'confirmed' | 'invalid'
  >(code ? 'ready' : 'invalid')

  async function complete() {
    if (!code || state !== 'ready') return
    setState('pending')
    setCode(null)
    const confirmed = await exchangeEmailLink(client, 'signup', code, flowId)
    if (confirmed) await discardEmailLinkSession(client)
    setState(confirmed ? 'confirmed' : 'invalid')
  }

  return (
    <AuthLayout
      title="Confirm your email"
      description="One quick step to finish setting up your account."
    >
      <div className="auth-form">
        {state === 'ready' && (
          <button
            className="auth-button"
            type="button"
            onClick={() => void complete()}
          >
            Continue to sign in
          </button>
        )}
        {state === 'pending' && (
          <p className="auth-message" role="status">
            Checking your confirmation link…
          </p>
        )}
        {state === 'confirmed' && (
          <p className="auth-message" role="status">
            Email confirmed. You can now sign in.
          </p>
        )}
        {state === 'invalid' && (
          <p className="auth-message" role="alert">
            We couldn’t verify this confirmation link. Sign in if you already
            confirmed your email, or request another message.
          </p>
        )}
      </div>
      <nav className="auth-links" aria-label="Account options">
        <a className="auth-link" href="/sign-in">
          {state === 'invalid' ? 'Sign in or resend confirmation' : 'Sign in'}
        </a>
      </nav>
    </AuthLayout>
  )
}
