import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useMatch,
  useNavigate,
} from 'react-router'
import { createEmailLinkClients } from './features/auth/email-link'
import {
  AuthProvider,
  createAuthClient,
  safeRedirect,
  useAuth,
} from './features/auth/session'
import { SignIn, SignOut } from './features/auth/sign-in'
import { Account } from './features/account/account'
import { isSafeBrowserAuthConfig } from './auth-config'

const Register = lazy(() =>
  import('./features/auth/register').then((module) => ({
    default: module.Register,
  })),
)
const ConfirmEmail = lazy(() =>
  import('./features/auth/confirm-email').then((module) => ({
    default: module.ConfirmEmail,
  })),
)
const ForgotPassword = lazy(() =>
  import('./features/auth/recovery').then((module) => ({
    default: module.ForgotPassword,
  })),
)
const ResetPassword = lazy(() =>
  import('./features/auth/recovery').then((module) => ({
    default: module.ResetPassword,
  })),
)

const authConfig = {
  url: import.meta.env.VITE_SUPABASE_URL,
  key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
}
const authClients = isSafeBrowserAuthConfig(authConfig.url, authConfig.key)
  ? {
      client: createAuthClient(authConfig.url, authConfig.key),
      emailClients: createEmailLinkClients(authConfig.url, authConfig.key),
    }
  : null

function ProtectedAccount() {
  const auth = useAuth()
  const navigate = useNavigate()
  const displayedOwner = useRef<string | null>(null)
  const cancelDeletionNotice = useRef<(() => void) | null>(null)
  const ownerId = auth.session?.user.id ?? null
  useLayoutEffect(() => {
    displayedOwner.current = ownerId
    return () => {
      displayedOwner.current = null
      cancelDeletionNotice.current?.()
      cancelDeletionNotice.current = null
    }
  }, [ownerId])

  async function finishDeletion(deletedOwner: string) {
    try {
      // The SDK may already have switched accounts even if React hasn't rendered
      // the new session yet. This is a local guard, not an atomic SDK operation.
      const { data, error } = await auth.client.auth.getSession()
      if (
        error ||
        data.session?.user.id !== deletedOwner ||
        displayedOwner.current !== deletedOwner
      )
        return
      const cancel = auth.armDeletionNotice(deletedOwner)
      if (!cancel) return
      cancelDeletionNotice.current = cancel
      try {
        // The SDK publishes SIGNED_OUT before its remote logout completes.
        await auth.client.auth.signOut({ scope: 'local' })
      } finally {
        cancel()
        if (cancelDeletionNotice.current === cancel)
          cancelDeletionNotice.current = null
      }
    } catch {
      // Keep the in-page confirmation when we can't complete local sign-out.
    }
  }

  if (auth.status === 'initializing')
    return (
      <main role="status" className="auth-shell">
        Loading your session…
      </main>
    )
  if (auth.status === 'unauthenticated' || !auth.session)
    return <Navigate to="/sign-in" replace />
  const { session } = auth
  return (
    <Account
      key={session.user.id}
      session={session}
      onDeleted={() => void finishDeletion(session.user.id)}
      sessionActions={
        <SignOut
          client={auth.client}
          onSignedOut={() => navigate('/sign-in', { replace: true })}
        />
      }
    />
  )
}

function SignInPage({ signupClient }: { signupClient: SupabaseClient }) {
  const auth = useAuth()
  const navigate = useNavigate()
  // Keep the one-shot message only for this visit, never in browser history.
  const [receiptGeneration, setReceiptGeneration] = useState(
    auth.deletionNotice ? auth.authenticationGeneration : null,
  )
  const accountDeleted = receiptGeneration === auth.authenticationGeneration
  useEffect(() => {
    if (!accountDeleted) return
    function clearRestoredNotice(event: PageTransitionEvent) {
      if (event.persisted) setReceiptGeneration(null)
    }
    // A restored document can retain React state after a full-page link.
    window.addEventListener('pageshow', clearRestoredNotice)
    return () => window.removeEventListener('pageshow', clearRestoredNotice)
  }, [accountDeleted])
  if (auth.status === 'initializing')
    return (
      <main role="status" className="auth-shell">
        Loading…
      </main>
    )
  if (auth.status === 'authenticated')
    return (
      <Navigate
        to={safeRedirect(
          new URLSearchParams(window.location.search).get('next'),
        )}
        replace
      />
    )
  return (
    <SignIn
      client={auth.client}
      signupClient={signupClient}
      accountDeleted={accountDeleted}
      onSignedIn={() =>
        navigate(
          safeRedirect(new URLSearchParams(window.location.search).get('next')),
          { replace: true },
        )
      }
    />
  )
}

function RoutesView({
  emailClients,
}: {
  emailClients: ReturnType<typeof createEmailLinkClients>
}) {
  const { deletionNotice, clearDeletionNotice } = useAuth()
  const onAccount = useMatch('/account') !== null
  useEffect(() => {
    // Account needs the handoff for its redirect. The next route consumes it
    // if it is Sign in, or discards it if the visitor went elsewhere.
    if (deletionNotice && !onAccount) clearDeletionNotice()
  }, [deletionNotice, onAccount, clearDeletionNotice])

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/sign-in" replace />} />
      <Route
        path="/register"
        element={<Register client={emailClients.signup} />}
      />
      <Route
        path="/sign-in"
        element={<SignInPage signupClient={emailClients.signup} />}
      />
      <Route
        path="/auth/confirm"
        element={<ConfirmEmail client={emailClients.signup} />}
      />
      <Route
        path="/forgot-password"
        element={<ForgotPassword client={emailClients.recovery} />}
      />
      <Route
        path="/reset-password"
        element={<ResetPassword client={emailClients.recovery} />}
      />
      <Route path="/account" element={<ProtectedAccount />} />
      <Route path="*" element={<Navigate to="/sign-in" replace />} />
    </Routes>
  )
}

function App() {
  if (!authClients)
    return (
      <main className="auth-shell auth-config-error">
        <section className="auth-panel" aria-labelledby="config-title">
          <p className="auth-kicker">Your campus, connected</p>
          <h1 id="config-title">Fatimania</h1>
          <p className="auth-message" role="alert">
            Authentication is not configured. Set VITE_SUPABASE_URL and
            VITE_SUPABASE_PUBLISHABLE_KEY. Legacy anon-key variables are not
            accepted.
          </p>
        </section>
      </main>
    )
  return (
    <BrowserRouter>
      <AuthProvider client={authClients.client}>
        <Suspense
          fallback={
            <main className="auth-shell" role="status">
              Loading…
            </main>
          }
        >
          <RoutesView emailClients={authClients.emailClients} />
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
