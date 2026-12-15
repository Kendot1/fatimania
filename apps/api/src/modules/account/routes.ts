import { Hono } from 'hono'
import type { Context } from 'hono'
import { createMiddleware } from 'hono/factory'
import { z } from 'zod'
import { createBearerAuth } from '../../middleware/auth.js'
import type { AuthEnv, AuthOptions } from '../../middleware/auth.js'
import { deleteAccount } from './deletion.js'
import { createAccountProvider } from './provider.js'
import { requestEmailChange } from './service.js'

const password = z.string().min(12).max(128).refine((value) => {
  for (const character of value) {
    const code = character.charCodeAt(0)
    if (code <= 0x1f || code === 0x7f) return false
  }
  return true
})
const deleteBody = z.strictObject({ currentPassword: password, confirmDeletion: z.literal(true) })
const emailBody = z.strictObject({ currentPassword: password, newEmail: z.email().max(254) })

const noStore = createMiddleware<AuthEnv>(async (c, next) => {
  c.header('Cache-Control', 'no-store')
  await next()
})

async function jsonBody(c: Context<AuthEnv>): Promise<unknown> {
  if (new URL(c.req.url).search || c.req.header('Content-Type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') return undefined
  return c.req.json<unknown>().catch(() => undefined)
}

type Failure = Exclude<Awaited<ReturnType<typeof deleteAccount>>, 'deleted'>
  | Exclude<Awaited<ReturnType<typeof requestEmailChange>>, 'accepted'>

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
    const unavailable = (c: Context<AuthEnv>) => c.json({ error: 'Authentication unavailable' }, 503)
    return router.post('/email-change', noStore, unavailable).delete('/', noStore, unavailable)
  }
  const bearer = createBearerAuth(options)
  const provider = createAccountProvider(options)

  router.delete('/', noStore, bearer, async (c) => {
    const parsed = deleteBody.safeParse(await jsonBody(c))
    if (!parsed.success) return failure(c, 'invalid')
    const { token, user } = c.var.auth
    if (!user.email || !options.serviceRoleKey) return failure(c, 'unavailable')
    const email = user.email
    const outcome = await deleteAccount({ userId: user.id, password: parsed.data.currentPassword, confirmDeletion: parsed.data.confirmDeletion }, {
      verifyPassword: (currentPassword) => provider.verifyPassword(email, currentPassword),
      deleteUser: (userId) => provider.deleteUser(token, userId),
    })
    return outcome === 'deleted' ? c.body(null, 204) : failure(c, outcome)
  })

  router.post('/email-change', noStore, bearer, async (c) => {
    const parsed = emailBody.safeParse(await jsonBody(c))
    if (!parsed.success) return failure(c, 'invalid')
    const { token, user } = c.var.auth
    if (!user.email) return failure(c, 'unavailable')
    const email = user.email
    const outcome = await requestEmailChange({ userId: user.id, email, ...parsed.data }, {
      verifyPassword: (currentPassword) => provider.verifyPassword(email, currentPassword),
      requestEmailChange: (newEmail) => provider.changeEmail(token, user.id, email, newEmail),
    })
    return outcome === 'accepted' ? c.json({ status: 'accepted' }, 202) : failure(c, outcome)
  })
  return router
}
