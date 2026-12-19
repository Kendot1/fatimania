/* eslint-disable react-refresh/only-export-components -- Auth provider and its public hooks share one module. */
import {
  createClient,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js'
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

export function createAuthClient(url: string, publicKey: string) {
  return createClient(url, publicKey, {
    auth: {
      detectSessionInUrl: false,
      persistSession: true,
      autoRefreshToken: true,
    },
  })
}

export function safeRedirect(path: string | null): string {
  return path === '/account' ? path : '/account'
}

type AuthState = {
  status: 'initializing' | 'authenticated' | 'unauthenticated'
  session: Session | null
  client: SupabaseClient
}
const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({
  client,
  children,
}: {
  client: SupabaseClient
  children: ReactNode
}) {
  const [state, setState] = useState<Omit<AuthState, 'client'>>({
    status: 'initializing',
    session: null,
  })
  useEffect(() => {
    let active = true
    let changed = false
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      changed = true
      if (active)
        setState({
          status: session ? 'authenticated' : 'unauthenticated',
          session,
        })
    })
    void client.auth
      .getSession()
      .then(({ data, error }) => {
        if (active && !changed)
          setState({
            status:
              !error && data.session ? 'authenticated' : 'unauthenticated',
            session: error ? null : data.session,
          })
      })
      .catch(() => {
        if (active && !changed)
          setState({ status: 'unauthenticated', session: null })
      })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [client])
  return (
    <AuthContext.Provider value={{ ...state, client }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) throw new Error('AuthProvider is required')
  return value
}
