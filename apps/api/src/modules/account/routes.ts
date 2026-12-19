import { Hono } from 'hono'
import type { Context } from 'hono'
import { createMiddleware } from 'hono/factory'
import { z } from 'zod'
import { createBearerAuth } from '../../middleware/auth.js'
import type { AuthEnv, AuthOptions } from '../../middleware/auth.js'
import { deleteAccount } from './deletion.js'
import { createAccountProvider } from './provider.js'
import { requestEmailChange } from './service.js'

const currentPassword = z.string().min(1)
const deleteBody = z.strictObject({
  currentPassword,
  confirmDeletion: z.literal(true),
})

const noStore = createMiddleware<AuthEnv>(async (c, next) => {
  c.header('Cache-Control', 'no-store')
  await next()
})

async function jsonBody(c: Context<AuthEnv>): Promise<unknown> {
  if (
    new URL(c.req.url).search ||
    c.req.header('Content-Type')?.split(';')[0]?.trim().toLowerCase() !==
      'application/json'
  )
    return undefined
  return c.req.json<unknown>().catch(() => undefined)
}

type Failure = Exclude<Awaited<ReturnType<typeof deleteAccount>>, 'deleted'>

const failures = {
  invalid: [400, 'Invalid request'],
  unauthorized: [401, 'Unauthorized'],
  reauthentication_failed: [401, 'Reauthentication failed'],
  rate_limited: [429, 'Too many requests. Try again later.'],
  failed: [503, 'Account operation failed'],
  unavailable: [503, 'Account operation unavailable'],
  unknown: [503, 'Account outcome unknown'],
} as const satisfies Record<Failure, readonly [number, string]>

function failure(c: Context<AuthEnv>, outcome: Failure) {
  const [status, error] = failures[outcome]
  return c.json({ error }, status)
}

export function createAccountRouter(options?: AuthOptions) {
  const router = new Hono<AuthEnv>()
  if (!options) {
    const unavailable = (c: Context<AuthEnv>) =>
      c.json({ error: 'Authentication unavailable' }, 503)
    return router.delete('/', noStore, unavailable)
  }
  const bearer = createBearerAuth(options)
  const provider = createAccountProvider(options)

  router.delete('/', noStore, bearer, async (c) => {
    const parsed = deleteBody.safeParse(await jsonBody(c))
    if (!parsed.success) return failure(c, 'invalid')
    const { token, user } = c.var.auth
    if (!user.email || !options.serviceRoleKey) return failure(c, 'unavailable')
    const email = user.email
    const outcome = await deleteAccount(
      {
        userId: user.id,
        password: parsed.data.currentPassword,
        confirmDeletion: parsed.data.confirmDeletion,
      },
      {
        verifyPassword: (currentPassword) =>
          provider.verifyPassword(email, currentPassword),
        deleteUser: (userId) => provider.deleteUser(token, userId),
      },
    )
    return outcome === 'deleted' ? c.body(null, 204) : failure(c, outcome)
  })

  const redirect = (() => {
    try {
      const value = options.emailChangeRedirectUrl
      if (!value || value.includes('?') || value.includes('#')) return null
      const url = new URL(value)
      if (
        url.username ||
        url.password ||
        url.pathname !== '/auth/email-change' ||
        (url.protocol !== 'https:' &&
          !(
            url.protocol === 'http:' &&
            ['localhost', '127.0.0.1'].includes(url.hostname)
          ))
      )
        return null
      return url.toString()
    } catch {
      return null
    }
  })()
  // Keep the mutation endpoint disabled outside tests until the full browser
  // and provider acceptance matrix has passed.
  if (redirect && process.env.NODE_ENV === 'test') {
    router.post('/email-change', noStore, bearer, async (c) => {
      const parsed = z
        .strictObject({
          currentPassword,
          newEmail: z.email().max(254),
          challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
          flowId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
        })
        .safeParse(await jsonBody(c))
      if (!parsed.success) return failure(c, 'invalid')
      const { user, token } = c.var.auth
      if (!user.email) return failure(c, 'unavailable')
      const email = user.email
      const destination = new URL(redirect)
      destination.searchParams.set('sb_flow_id', parsed.data.flowId)
      const outcome = await requestEmailChange(
        { userId: user.id, email, ...parsed.data },
        {
          verifyPassword: (password) =>
            provider.verifyPassword(email, password),
          requestEmailChange: (next) =>
            provider.changeEmail(
              token,
              user.id,
              email,
              next,
              parsed.data.challenge,
              destination.toString(),
            ),
        },
      )
      return outcome === 'accepted'
        ? c.json({ status: 'accepted' }, 202)
        : failure(c, outcome)
    })
  }

  return router
}
