import { z } from 'zod'
import { getLiveUser } from '../../middleware/auth.js'
import type { AuthOptions } from '../../middleware/auth.js'

export type Reauthentication =
  | { kind: 'verified'; id: string }
  | { kind: 'reauthentication_failed' | 'unavailable' | 'rate_limited' }

const accessToken = z.string().regex(/^[^\s,]+$/)
const passwordSession = z.object({ access_token: accessToken, user: z.object({ id: z.uuid() }) })
const providerError = z.object({ code: z.string() })
const updatedUser = z.object({ id: z.uuid(), email: z.email() })
const hardDeleteAcknowledgement = z.strictObject({})

export function createAccountProvider(options: AuthOptions) {
  const { url, publishableKey, serviceRoleKey, fetch = globalThis.fetch } = options

  function request(path: string, method: string, key: string, token: string, body?: object) {
    return fetch(new URL(`/auth/v1/${path}`, url), {
      method,
      headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(5_000),
    })
  }

  return {
    async verifyPassword(email: string, password: string): Promise<Reauthentication> {
      try {
        const response = await request('token?grant_type=password', 'POST', publishableKey, publishableKey, { email, password })
        if (response.status === 429) return { kind: 'rate_limited' }
        if (!response.ok) {
          const error = providerError.safeParse(await response.json())
          if (error.success && ['invalid_credentials', 'email_not_confirmed'].includes(error.data.code)) {
            return { kind: 'reauthentication_failed' }
          }
          return { kind: 'unavailable' }
        }

        const data: unknown = await response.json()
        const tempSession = z.object({ access_token: accessToken }).safeParse(data)
        if (!tempSession.success) return { kind: 'unavailable' }

        // Revoke only the password-check session, even if its identity is mismatched.
        const cleanup = await request('logout?scope=local', 'POST', publishableKey, tempSession.data.access_token)
        if (cleanup.status !== 204) return { kind: 'unavailable' }
        const verified = passwordSession.safeParse(data)
        return verified.success ? { kind: 'verified', id: verified.data.user.id } : { kind: 'unavailable' }
      } catch {
        return { kind: 'unavailable' }
      }
    },

    async changeEmail(token: string, userId: string, currentEmail: string, newEmail: string) {
      try {
        // The data client uses accessToken, which disables its SDK auth interface.
        const response = await request('user', 'PUT', publishableKey, token, { email: newEmail })
        if (response.status === 401 || response.status === 403) return 'unauthorized' as const
        if (response.status === 429) return 'rate_limited' as const
        if (response.status === 409 || response.status === 422) {
          const error = providerError.safeParse(await response.json())
          if (error.success && ['email_exists', 'user_already_exists'].includes(error.data.code)) return 'accepted' as const
          return 'failed' as const
        }
        if (response.status !== 200) return 'failed' as const
        const result = updatedUser.safeParse(await response.json())
        return result.success && result.data.id === userId && result.data.email === currentEmail ? 'accepted' as const : 'failed' as const
      } catch {
        return 'failed' as const
      }
    },

    async deleteUser(token: string, userId: string) {
      if (!serviceRoleKey) return 'unavailable' as const
      // Unlike the email mutation, the admin request cannot enforce caller liveness itself.
      const caller = await getLiveUser(options, token)
      if (caller.status === 503) return 'unavailable' as const
      if (caller.status !== 200 || caller.user.id !== userId) return 'unauthorized' as const

      try {
        const response = await request(`admin/users/${userId}`, 'DELETE', serviceRoleKey, serviceRoleKey, { should_soft_delete: false })
        if (response.status === 204) return 'deleted' as const
        if (response.status === 200 && hardDeleteAcknowledgement.safeParse(await response.json()).success) return 'deleted' as const
        if (response.status === 429) return 'rate_limited' as const
        if (response.status >= 400 && response.status < 500 && response.status !== 408) return 'failed' as const
        return 'unknown' as const
      } catch {
        return 'unknown' as const
      }
    },
  }
}
