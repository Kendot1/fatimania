import type { Session } from '@supabase/supabase-js'
import { useEffect, useState, type FormEvent } from 'react'
import { AuthLayout } from '../auth/auth-layout'

type AccountInfo = { email: string; emailConfirmed: boolean }
type ResultState = 'idle' | 'pending' | 'accepted' | 'unknown' | 'failed'

async function accountRequest(
  session: Session,
  method: 'GET' | 'DELETE',
  body?: object,
) {
  return fetch('/api/v1/account', {
    method,
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
}

export function Account({
  session,
  onDeleted,
}: {
  session: Session
  onDeleted: () => void
}) {
  const [accountResult, setAccountResult] = useState<{
    token: string
    account: AccountInfo | null
    error: boolean
  } | null>(null)
  const [deletePassword, setDeletePassword] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [deleteState, setDeleteState] = useState<ResultState>('idle')
  const account =
    accountResult?.token === session.access_token ? accountResult.account : null
  const loadError =
    accountResult?.token === session.access_token && accountResult.error
  const loading = accountResult?.token !== session.access_token
  useEffect(() => {
    let active = true
    void accountRequest(session, 'GET')
      .then(async (response) => {
        if (!response.ok) throw new Error('load')
        const value = (await response.json()) as AccountInfo
        if (active)
          setAccountResult({
            token: session.access_token,
            account: value,
            error: false,
          })
      })
      .catch(() => {
        if (active)
          setAccountResult({
            token: session.access_token,
            account: null,
            error: true,
          })
      })
    return () => {
      active = false
    }
  }, [session])

  async function deleteAccount(event: FormEvent) {
    event.preventDefault()
    setDeleteState('pending')
    try {
      const response = await accountRequest(session, 'DELETE', {
        currentPassword: deletePassword,
        confirmDeletion: confirmed,
      })
      if (response.status === 204) {
        setDeleteState('accepted')
        onDeleted()
        return
      }
      setDeleteState(response.status >= 500 ? 'unknown' : 'failed')
    } catch {
      setDeleteState('unknown')
    }
    setDeletePassword('')
  }

  return (
    <AuthLayout
      title="Your account"
      description="Review your account details and manage account access."
    >
      <div className="account-page">
        {loading && (
          <p className="auth-message" role="status">
            Loading account…
          </p>
        )}
        {loadError && (
          <p className="auth-message" role="alert">
            We couldn’t load your account. Please try again later.
          </p>
        )}
        {account && (
          <section className="account-section" aria-label="Account details">
            <h2>Account details</h2>
            <p className="account-email">Email: {account.email}</p>
            <p>
              Email confirmation:{' '}
              {account.emailConfirmed ? 'Confirmed' : 'Not confirmed'}
            </p>
          </section>
        )}
        <section className="account-section">
          <h2>Delete account</h2>
          <p>
            This permanently deletes your account. You may need to sign in again
            afterward.
          </p>
          <form className="grid gap-3" onSubmit={deleteAccount}>
            <label className="account-field">
              Current password
              <input
                type="password"
                name="currentPassword"
                required
                autoComplete="current-password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
              />
            </label>
            <label className="account-confirm">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              I understand this permanently deletes my account.
            </label>
            <button
              className="auth-button"
              type="submit"
              disabled={!confirmed || deleteState === 'pending'}
            >
              {deleteState === 'pending' ? 'Deleting…' : 'Delete my account'}
            </button>
          </form>
          {deleteState === 'unknown' && (
            <p className="auth-message" role="alert">
              We couldn’t confirm the deletion result. Do not retry yet; sign in
              or contact support to check your account.
            </p>
          )}
          {deleteState === 'failed' && (
            <p className="auth-message" role="alert">
              We couldn’t process the deletion. Check your details and try again
              later.
            </p>
          )}
        </section>
      </div>
    </AuthLayout>
  )
}
