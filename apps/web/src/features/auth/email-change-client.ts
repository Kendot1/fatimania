import { createClient, type User } from '@supabase/supabase-js'

type Credentials = { access_token: string; refresh_token: string }

export function createEmailChangeClient(
  url: string,
  key: string,
  fetcher: typeof fetch = fetch,
) {
  let currentPassword = ''
  const result: { outcome: 'accepted' | 'failed' | 'unknown' } = {
    outcome: 'failed',
  }
  let inFlight = false
  let sessionData: string | null = null
  let restoredUser: User | null = null
  const storageKey = `fatimania:${new URL(url).href}:email-change`
  const client = createClient(url, key, {
    auth: {
      flowType: 'pkce',
      detectSessionInUrl: false,
      autoRefreshToken: false,
      storageKey,
      storage: {
        getItem: (name: string) =>
          name === storageKey ? sessionData : localStorage.getItem(name),
        setItem: (name: string, value: string) => {
          if (name === storageKey) sessionData = value
          else localStorage.setItem(name, value)
        },
        removeItem: (name: string) => {
          if (name === storageKey) sessionData = null
          else localStorage.removeItem(name)
        },
      },
      experimental: { appendPkceFlowIdToRedirects: true },
    },
    global: {
      fetch: async (input, init) => {
        const target = new URL(String(input))
        if (target.pathname !== '/auth/v1/user' || init?.method !== 'PUT')
          return fetcher(input, init)
        const payload = JSON.parse(String(init.body)) as {
          email: string
          code_challenge: string
          code_challenge_method: string
        }
        const flowId = new URL(
          target.searchParams.get('redirect_to') ?? '',
        ).searchParams.get('sb_flow_id')
        if (payload.code_challenge_method !== 's256' || !flowId)
          throw new Error('PKCE unavailable')
        let response: Response
        try {
          response = await fetcher('/api/v1/account/email-change', {
            method: 'POST',
            headers: {
              Authorization:
                new Headers(init.headers).get('Authorization') ?? '',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              currentPassword,
              newEmail: payload.email,
              challenge: payload.code_challenge,
              flowId,
            }),
          })
        } catch {
          result.outcome = 'unknown'
          return Response.json(restoredUser)
        }
        result.outcome =
          response.status === 202
            ? 'accepted'
            : response.status >= 500
              ? 'unknown'
              : 'failed'
        if (result.outcome === 'failed')
          throw new Error('Email request unavailable')
        return Response.json(restoredUser)
      },
    },
  })
  return {
    client,
    async request(session: Credentials, email: string, password: string) {
      if (inFlight) return 'failed'
      inFlight = true
      currentPassword = password
      result.outcome = 'failed'
      try {
        const restored = await client.auth.setSession(session)
        if (restored.error || !restored.data.user) return 'failed'
        restoredUser = restored.data.user
        await client.auth.updateUser(
          { email },
          { emailRedirectTo: `${window.location.origin}/auth/email-change` },
        )
        return result.outcome
      } catch {
        return 'unknown'
      } finally {
        currentPassword = ''
        restoredUser = null
        sessionData = null
        inFlight = false
      }
    },
  }
}
