import { createClient } from '@supabase/supabase-js'
import { createMiddleware } from 'hono/factory'
import { z } from 'zod'

const confirmedUser = z.object({
  id: z.uuid(),
  email: z.email().optional(),
  email_confirmed_at: z.iso.datetime({ offset: true }),
})

export type AuthOptions = {
  url: string
  publishableKey: string
  serviceRoleKey?: string
  emailChangeRedirectUrl?: string
  fetch?: typeof fetch
}

export type AuthEnv = {
  Variables: {
    auth: {
      user: z.infer<typeof confirmedUser>
      token: string
      supabase: ReturnType<typeof createClient>
    }
  }
}

export async function getLiveUser(
  { url, publishableKey, fetch = globalThis.fetch }: AuthOptions,
  token: string,
) {
  try {
    // Auth checks session liveness in addition to verifying the JWT.
    const response = await fetch(new URL('/auth/v1/user', url), {
      headers: { apikey: publishableKey, Authorization: `Bearer ${token}` },
      redirect: 'error',
      signal: AbortSignal.timeout(5_000),
    })
    if (response.status === 401 || response.status === 403)
      return { status: 401 } as const
    if (!response.ok) return { status: 503 } as const
    const result = confirmedUser.safeParse(await response.json())
    return result.success
      ? ({ status: 200, user: result.data } as const)
      : ({ status: 401 } as const)
  } catch {
    return { status: 503 } as const
  }
}

export function createBearerAuth(options: AuthOptions) {
  const { url, publishableKey, fetch = globalThis.fetch } = options
  return createMiddleware<AuthEnv>(async (c, next) => {
    const authorization = c.req.header('Authorization')
    const token = authorization?.match(/^Bearer ([^\s,]+)$/i)?.[1]
    if (!token) return c.json({ error: 'Unauthorized' }, 401)

    const result = await getLiveUser(options, token)
    if (result.status === 401) return c.json({ error: 'Unauthorized' }, 401)
    if (result.status === 503)
      return c.json({ error: 'Authentication unavailable' }, 503)

    c.set('auth', {
      user: result.user,
      token,
      supabase: createClient(url, publishableKey, {
        accessToken: async () => token,
        global: { fetch },
      }),
    })
    await next()
  })
}
