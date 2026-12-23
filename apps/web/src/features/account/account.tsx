import type { Session } from '@supabase/supabase-js'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { AuthLayout } from '../auth/auth-layout'

type AccountInfo = { email: string; emailConfirmed: boolean }
type AccountDetails =
  | { state: 'ready'; account: AccountInfo }
  | { state: 'failed' | 'needs-sign-in' }
type DeletionFailure =
  'failed' | 'unknown' | 'needs-sign-in' | 'password-unverified'
type ResultState =
  'idle' | 'draft-cleared' | 'pending' | 'accepted' | DeletionFailure

function accountInfo(value: unknown): AccountInfo | null {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    !('email' in value) ||
    typeof value.email !== 'string' ||
    !value.email.trim() ||
    !('emailConfirmed' in value) ||
    typeof value.emailConfirmed !== 'boolean'
  )
    return null
  return { email: value.email, emailConfirmed: value.emailConfirmed }
}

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

async function deletionFailure(response: Response): Promise<DeletionFailure> {
  if (response.status === 401) {
    // The API distinguishes caller denial from a refused password check.
    // A missing or unfamiliar error is not evidence of either outcome.
    const body: unknown = await response.json().catch(() => null)
    if (body && typeof body === 'object' && 'error' in body) {
      if (body.error === 'Unauthorized') return 'needs-sign-in'
      if (body.error === 'Reauthentication failed') return 'password-unverified'
    }
    return 'unknown'
  }
  if (response.status === 400 || response.status === 429) return 'failed'
  if (response.status === 503) {
    // Our API uses 503 for both definitive refusals and uncertain outcomes.
    // Never encourage a retry for unexpected or unreadable responses.
    const body: unknown = await response.json().catch(() => null)
    if (
      body &&
      typeof body === 'object' &&
      'error' in body &&
      (body.error === 'Authentication unavailable' ||
        body.error === 'Account operation unavailable' ||
        body.error === 'Account operation failed')
    ) {
      return 'failed'
    }
  }
  return 'unknown'
}

export function Account({
  session,
  onDeleted,
  sessionActions,
}: {
  session: Session
  onDeleted: () => void
  sessionActions?: ReactNode
}) {
  const [accountResult, setAccountResult] = useState<{
    token: string
    details: AccountDetails
  } | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const detailsHeading = useRef<HTMLHeadingElement>(null)
  const deletionHeading = useRef<HTMLHeadingElement>(null)
  const [deletePassword, setDeletePassword] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [deleteState, setDeleteState] = useState<ResultState>('idle')
  const deletionLocked = useRef(false)
  const accountVisible = useRef(false)
  useLayoutEffect(() => {
    accountVisible.current = true
    return () => {
      accountVisible.current = false
    }
  }, [])
  const deletionBlocked =
    deleteState !== 'idle' &&
    deleteState !== 'draft-cleared' &&
    deleteState !== 'failed' &&
    deleteState !== 'password-unverified'
  const details =
    accountResult?.token === session.access_token ? accountResult.details : null
  useEffect(() => {
    let active = true
    async function loadAccount() {
      let result: AccountDetails
      try {
        const response = await accountRequest(session, 'GET')
        if (response.status === 401) result = { state: 'needs-sign-in' }
        else if (!response.ok) result = { state: 'failed' }
        else {
          const account = accountInfo(await response.json())
          result = account ? { state: 'ready', account } : { state: 'failed' }
        }
      } catch {
        result = { state: 'failed' }
      }
      if (active)
        setAccountResult({ token: session.access_token, details: result })
    }
    void loadAccount()
    return () => {
      active = false
    }
  }, [session, loadAttempt])

  function retryAccountDetails() {
    // Keep keyboard focus in the details section when the retry button goes away.
    detailsHeading.current?.focus()
    setAccountResult(null)
    setLoadAttempt((attempt) => attempt + 1)
  }

  function clearDeletionDraft() {
    // A submitted or uncertain deletion cannot be cancelled from this form.
    if (
      deletionLocked.current ||
      deletionBlocked ||
      (!deletePassword && !confirmed)
    )
      return
    setDeletePassword('')
    setConfirmed(false)
    setDeleteState('draft-cleared')
    deletionHeading.current?.focus()
  }

  async function deleteAccount(event: FormEvent) {
    event.preventDefault()
    if (deletionLocked.current || !confirmed || !deletePassword) return
    // Lock synchronously: duplicate submit events can arrive before a render.
    deletionLocked.current = true
    setDeleteState('pending')
    let outcome: 'accepted' | DeletionFailure
    try {
      const response = await accountRequest(session, 'DELETE', {
        currentPassword: deletePassword,
        confirmDeletion: confirmed,
      })
      outcome =
        response.status === 204 ? 'accepted' : await deletionFailure(response)
    } catch {
      outcome = 'unknown'
    }
    // A result from a prior account must not update or sign out the new one.
    if (!accountVisible.current) return
    if (outcome === 'failed' || outcome === 'password-unverified')
      deletionLocked.current = false
    setDeleteState(outcome)
    setDeletePassword('')
    if (outcome === 'accepted') onDeleted()
  }

  return (
    <AuthLayout
      title="Your account"
      description="Review your account details and manage account access."
    >
      <div className="account-page">
        <section className="account-section" aria-labelledby="account-details">
          <h2 id="account-details" ref={detailsHeading} tabIndex={-1}>
            Account details
          </h2>
          {!details && (
            <div className="auth-message" role="status">
              Loading account…
            </div>
          )}
          {details?.state === 'needs-sign-in' && (
            <div className="auth-message" role="alert">
              This session can’t access your account. Sign out, then sign in
              again.
            </div>
          )}
          {details?.state === 'failed' && (
            <>
              <div className="auth-message" role="alert">
                We couldn’t load your account details.
              </div>
              <button
                className="auth-button auth-button-secondary"
                type="button"
                onClick={retryAccountDetails}
              >
                Retry account details
              </button>
            </>
          )}
          {details?.state === 'ready' && (
            <>
              <p className="account-email">Email: {details.account.email}</p>
              <p>
                Email confirmation:{' '}
                {details.account.emailConfirmed ? 'Confirmed' : 'Not confirmed'}
              </p>
            </>
          )}
        </section>
        {sessionActions}
        <section
          className="account-section"
          aria-labelledby="delete-account-heading"
        >
          <h2 id="delete-account-heading" ref={deletionHeading} tabIndex={-1}>
            Delete account
          </h2>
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
                readOnly={deletionBlocked}
                onChange={(e) => {
                  setDeletePassword(e.target.value)
                  if (deleteState === 'draft-cleared') setDeleteState('idle')
                }}
              />
            </label>
            <label className="account-confirm">
              <input
                type="checkbox"
                checked={confirmed}
                disabled={deletionBlocked}
                onChange={(e) => {
                  setConfirmed(e.target.checked)
                  if (deleteState === 'draft-cleared') setDeleteState('idle')
                }}
              />
              I understand this permanently deletes my account.
            </label>
            <button
              className="auth-button"
              type="submit"
              disabled={!confirmed || deletionBlocked}
            >
              {deleteState === 'pending' ? 'Deleting…' : 'Delete my account'}
            </button>
            {!deletionBlocked && (deletePassword || confirmed) && (
              <button
                className="auth-button auth-button-secondary"
                type="button"
                onClick={clearDeletionDraft}
              >
                Cancel deletion
              </button>
            )}
          </form>
          {deleteState === 'draft-cleared' && (
            <p className="auth-message" role="status">
              Deletion form cleared. No new deletion request was sent.
            </p>
          )}
          {deleteState === 'accepted' && (
            <p className="auth-message" role="status">
              Account deletion confirmed. Refresh this page if it does not
              return to sign-in.
            </p>
          )}
          {deleteState === 'unknown' && (
            <p className="auth-message" role="alert">
              We couldn’t confirm the deletion result. Do not retry yet; sign in
              or contact support to check your account.
            </p>
          )}
          {deleteState === 'needs-sign-in' && (
            <p className="auth-message" role="alert">
              This request wasn’t authorized. Sign out, then sign in again.
            </p>
          )}
          {deleteState === 'password-unverified' && (
            <p className="auth-message" role="alert">
              We couldn’t verify your current password. Check it and try again.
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
