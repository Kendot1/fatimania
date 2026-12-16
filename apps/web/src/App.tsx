import { createClient } from '@supabase/supabase-js'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from 'react-router'
import { ConfirmEmail } from './features/auth/confirm-email'
import { createEmailLinkClients } from './features/auth/email-link'
import { ForgotPassword, ResetPassword } from './features/auth/recovery'
import { Register } from './features/auth/register'
import {
  AuthProvider,
  createAuthClient,
  safeRedirect,
  useAuth,
} from './features/auth/session'
import { SignIn, SignOut } from './features/auth/sign-in'
import { Account } from './features/account/account'
import { EmailChange } from './features/account/email-change'
import { EmailChangeCallback } from './features/auth/email-change'
import { createEmailChangeClient } from './features/auth/email-change-client'

const authConfig = {
  url: import.meta.env.VITE_SUPABASE_URL,
  key: import.meta.env.VITE_SUPABASE_ANON_KEY,
}
function validAuthConfig(url: string | undefined, key: string | undefined) {
  if (!url || !key?.trim()) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}
const configured = validAuthConfig(authConfig.url, authConfig.key)
const client = configured
  ? createAuthClient(authConfig.url, authConfig.key)
  : createClient('http://127.0.0.1:54321', 'unconfigured-public-key')
const emailChange =
  configured &&
  import.meta.env.DEV &&
  import.meta.env.VITE_EMAIL_CHANGE_TEST === '1'
    ? createEmailChangeClient(authConfig.url, authConfig.key)
    : null
const emailClients = configured
  ? createEmailLinkClients(authConfig.url, authConfig.key)
  : { signup: client, recovery: client }

function ProtectedAccount() {
  const auth = useAuth()
  const navigate = useNavigate()
  if (auth.status === 'initializing')
    return (
      <main role="status" className="p-6">
        Loading your session…
      </main>
    )
  if (auth.status === 'unauthenticated' || !auth.session)
    return <Navigate to="/sign-in" replace />
  return (
    <>
      <Account
        session={auth.session}
        onDeleted={() => {
          void auth.client.auth.signOut({ scope: 'local' })
          navigate('/sign-in', { replace: true })
        }}
      />
      {emailChange && (
        <div className="mx-auto max-w-md px-6">
          <EmailChange session={auth.session} adapter={emailChange} />
        </div>
      )}
      <div className="mx-auto max-w-md px-6">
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
      <main role="status" className="p-6">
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
      {emailChange && (
        <Route
          path="/auth/email-change"
          element={<EmailChangeCallback client={emailChange.client} />}
        />
      )}
      <Route path="/account" element={<ProtectedAccount />} />
      <Route path="*" element={<Navigate to="/sign-in" replace />} />
    </Routes>
  )
}

function App() {
  if (!configured)
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-center text-white">
        <div>
          <h1 className="text-3xl font-bold">Fatimania</h1>
          <p role="alert" className="mt-3 text-slate-300">
            Authentication is not configured. Set VITE_SUPABASE_URL and
            VITE_SUPABASE_ANON_KEY.
          </p>
        </div>
      </main>
    )
  return (
    <BrowserRouter>
      <AuthProvider client={client}>
        <RoutesView />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
