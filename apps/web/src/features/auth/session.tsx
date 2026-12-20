/* eslint-disable react-refresh/only-export-components -- Auth provider and its public hooks share one module. */
import {
  createClient,
  type AuthChangeEvent,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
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

type AuthSnapshot = {
  status: 'initializing' | 'authenticated' | 'unauthenticated'
  session: Session | null
  deletionNotice: boolean
  authenticationGeneration: number
}

type AuthState = AuthSnapshot & {
  client: SupabaseClient
  armDeletionNotice: (ownerId: string) => (() => void) | null
  clearDeletionNotice: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({
  client,
  children,
}: {
  client: SupabaseClient
  children: ReactNode
}) {
  const [state, setState] = useState<AuthSnapshot>({
    status: 'initializing',
    session: null,
    deletionNotice: false,
    authenticationGeneration: 0,
  })
  const observedOwner = useRef<string | null>(null)
  const pendingDeletion = useRef<{ ownerId: string } | null>(null)

  const armDeletionNotice = useCallback((ownerId: string) => {
    if (observedOwner.current !== ownerId) return null
    const attempt = { ownerId }
    pendingDeletion.current = attempt
    return () => {
      if (pendingDeletion.current === attempt) pendingDeletion.current = null
    }
  }, [])
  const clearDeletionNotice = useCallback(() => {
    setState((previous) =>
      previous.deletionNotice
        ? { ...previous, deletionNotice: false }
        : previous,
    )
  }, [])

  useEffect(() => {
    let active = true
    let changed = false
    function updateSession(session: Session | null, event?: AuthChangeEvent) {
      if (!active) return
      const ownerId = session?.user.id ?? null
      const pending = pendingDeletion.current
      // Match the SDK transition, not just the last account React rendered.
      const confirmed =
        event === 'SIGNED_OUT' &&
        !session &&
        pending !== null &&
        pending.ownerId === observedOwner.current
      if (
        event === 'SIGNED_OUT' ||
        event === 'SIGNED_IN' ||
        ownerId !== observedOwner.current
      )
        pendingDeletion.current = null
      observedOwner.current = ownerId
      const authenticated = session !== null || event === 'SIGNED_IN'

      setState((previous) => ({
        status: session ? 'authenticated' : 'unauthenticated',
        session,
        // Repeated signed-out notifications can't erase or replay a receipt.
        deletionNotice:
          confirmed || (!authenticated && previous.deletionNotice),
        // Preserve an authenticated interruption even if React batches it
        // with a subsequent SIGNED_OUT on the same Sign in screen.
        authenticationGeneration:
          previous.authenticationGeneration + (authenticated ? 1 : 0),
      }))
    }
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      changed = true
      updateSession(session, event)
    })
    void client.auth
      .getSession()
      .then(({ data, error }) => {
        if (!changed) updateSession(error ? null : data.session)
      })
      .catch(() => {
        if (!changed) updateSession(null)
      })
    return () => {
      active = false
      observedOwner.current = null
      pendingDeletion.current = null
      subscription.unsubscribe()
    }
  }, [client])
  return (
    <AuthContext.Provider
      value={{ ...state, client, armDeletionNotice, clearDeletionNotice }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) throw new Error('AuthProvider is required')
  return value
}
