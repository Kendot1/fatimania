import { lazy, Suspense, useLayoutEffect, useRef } from 'react'
import { createClient } from '@supabase/supabase-js'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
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
const EmailChangeCallback = lazy(() =>
  import('./features/auth/email-change').then((module) => ({
    default: module.EmailChangeCallback,
  })),
)

const authConfig = {
  url: import.meta.env.VITE_SUPABASE_URL,
  key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
}
const configured = isSafeBrowserAuthConfig(authConfig.url, authConfig.key)
const client = configured
  ? createAuthClient(authConfig.url, authConfig.key)
  : createClient('http://127.0.0.1:54321', 'unconfigured-public-key')
const emailClients = configured
  ? createEmailLinkClients(authConfig.url, authConfig.key)
  : { signup: client, recovery: client }

function ProtectedAccount() {
  const auth = useAuth()
  const navigate = useNavigate()
  const displayedOwner = useRef<string | null>(null)
  const ownerId = auth.session?.user.id ?? null
  useLayoutEffect(() => {
    displayedOwner.current = ownerId
    return () => {
      displayedOwner.current = null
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
      const { error: signOutError } = await auth.client.auth.signOut({
        scope: 'local',
      })
      if (!signOutError && displayedOwner.current === deletedOwner)
        navigate('/sign-in', { replace: true })
    } catch {
      // Do not affect another session when the current owner can't be confirmed.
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
    <>
      <Account
        key={session.user.id}
        session={session}
        onDeleted={() => void finishDeletion(session.user.id)}
      />
      <div className="account-signout">
        <SignOut
          client={auth.client}
          onSignedOut={() => navigate('/sign-in', { replace: true })}
        />
      </div>
    </>
  )
}

function SignInPage() {
  const auth = useAuth()
  const navigate = useNavigate()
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
      signupClient={emailClients.signup}
      onSignedIn={() =>
        navigate(
          safeRedirect(new URLSearchParams(window.location.search).get('next')),
          { replace: true },
        )
      }
    />
  )
}

function RoutesView() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/sign-in" replace />} />
      <Route
        path="/register"
        element={<Register client={emailClients.signup} />}
      />
      <Route path="/sign-in" element={<SignInPage />} />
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
      <Route
        path="/auth/email-change"
        element={<EmailChangeCallback client={emailClients.signup} />}
      />
      <Route path="/account" element={<ProtectedAccount />} />
      <Route path="*" element={<Navigate to="/sign-in" replace />} />
    </Routes>
  )
}

function App() {
  if (!configured)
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
      <AuthProvider client={client}>
        <Suspense
          fallback={
            <main className="auth-shell" role="status">
              Loading…
            </main>
          }
        >
          <RoutesView />
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
