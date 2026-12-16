import type { Session } from '@supabase/supabase-js'
import { useEffect, useState, type FormEvent } from 'react'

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
  const [account, setAccount] = useState<AccountInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [deleteState, setDeleteState] = useState<ResultState>('idle')
  useEffect(() => {
    let active = true
    void accountRequest(session, 'GET')
      .then(async (response) => {
        if (!response.ok) throw new Error('load')
        const value = (await response.json()) as AccountInfo
        if (active) setAccount(value)
      })
      .catch(() => {
        if (active) setLoadError(true)
      })
      .finally(() => {
        if (active) setLoading(false)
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
    <main className="mx-auto max-w-md space-y-6 p-6">
      <h1>Your account</h1>
      {loading && <p role="status">Loading account…</p>}
      {loadError && (
        <p role="alert">
          We couldn’t load your account. Please try again later.
        </p>
      )}
      {account && (
        <section aria-label="Account details">
          <p>Email: {account.email}</p>
          <p>
            Email confirmation:{' '}
            {account.emailConfirmed ? 'Confirmed' : 'Not confirmed'}
          </p>
        </section>
      )}
      <section className="space-y-3">
        <h2>Delete account</h2>
        <p>
          This permanently deletes your account. You may need to sign in again
          afterward.
        </p>
        <form className="grid gap-3" onSubmit={deleteAccount}>
          <label>
            Current password
            <input
              className="min-h-11 w-full border p-2"
              type="password"
              required
              autoComplete="current-password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
            />
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            I understand this permanently deletes my account.
          </label>
          <button
            className="min-h-11"
            type="submit"
            disabled={!confirmed || deleteState === 'pending'}
          >
            {deleteState === 'pending' ? 'Deleting…' : 'Delete my account'}
          </button>
        </form>
        {deleteState === 'unknown' && (
          <p role="alert">
            We couldn’t confirm the deletion result. Do not retry yet; sign in
            or contact support to check your account.
          </p>
        )}
        {deleteState === 'failed' && (
          <p role="alert">
            We couldn’t process the deletion. Check your details and try again
            later.
          </p>
        )}
      </section>
    </main>
  )
}
