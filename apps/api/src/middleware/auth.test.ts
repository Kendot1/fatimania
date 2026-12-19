import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { createBearerAuth } from './auth.js'
import type { AuthEnv } from './auth.js'

function protectedApp(provider: typeof fetch) {
  const app = new Hono<AuthEnv>()
  app.get(
    '/protected',
    createBearerAuth({
      url: 'http://127.0.0.1:15421',
      publishableKey: 'test-key',
      fetch: provider,
    }),
    (c) => c.json({ id: c.var.auth.user.id }),
  )
  return app
}

const bearer = { Authorization: 'Bearer example-token' }
const authUser = {
  id: '749de12b-ce34-4923-8455-133312c3f4c3',
  email_confirmed_at: '2026-01-01T00:00:00Z',
}

describe('protected bearer authentication', () => {
  it('uses the provider-verified identity, not a caller-supplied user', async () => {
    const app = protectedApp(async (input, init) => {
      expect(String(input)).toBe('http://127.0.0.1:15421/auth/v1/user')
      expect(new Headers(init?.headers).get('authorization')).toBe(
        bearer.Authorization,
      )
      return Response.json(authUser)
    })
    const response = await app.request('/protected?userId=other', {
      headers: bearer,
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ id: authUser.id })
  })

  it.each([undefined, 'Basic example-token', 'Bearer first second'])(
    'denies a missing or malformed header without contacting Auth (%s)',
    async (authorization) => {
      let called = false
      const app = protectedApp(async () => {
        called = true
        return Response.json(authUser)
      })
      const headers = authorization
        ? { Authorization: authorization }
        : undefined
      expect((await app.request('/protected', { headers })).status).toBe(401)
      expect(called).toBe(false)
    },
  )

  it.each([401, 403])(
    'denies a token rejected by Auth (%s)',
    async (status) => {
      const app = protectedApp(async () =>
        Response.json({ message: 'private' }, { status }),
      )
      const response = await app.request('/protected', { headers: bearer })
      expect(response.status).toBe(401)
      expect(await response.text()).not.toContain('private')
    },
  )

  it('denies a user whose email is not confirmed', async () => {
    const app = protectedApp(async () => Response.json({ id: authUser.id }))
    expect((await app.request('/protected', { headers: bearer })).status).toBe(
      401,
    )
  })

  it('uses only the verified caller token for user-scoped data requests', async () => {
    const app = new Hono<AuthEnv>()
    let dataAuthorization: string | null = null
    app.get(
      '/protected',
      createBearerAuth({
        url: 'http://127.0.0.1:15421',
        publishableKey: 'test-key',
        fetch: async (input, init) => {
          if (new URL(String(input)).pathname === '/auth/v1/user')
            return Response.json(authUser)
          dataAuthorization = new Headers(init?.headers).get('authorization')
          return Response.json([])
        },
      }),
      async (c) => {
        const { error } = await c.var.auth.supabase.from('example').select('id')
        return c.body(null, error ? 500 : 204)
      },
    )
    expect((await app.request('/protected', { headers: bearer })).status).toBe(
      204,
    )
    expect(dataAuthorization).toBe(bearer.Authorization)
  })

  it('fails closed when Auth is unavailable', async () => {
    const app = protectedApp(async () => {
      throw new Error('private provider details')
    })
    const response = await app.request('/protected', { headers: bearer })
    expect(response.status).toBe(503)
    expect(await response.text()).not.toContain('private provider details')
  })
})
