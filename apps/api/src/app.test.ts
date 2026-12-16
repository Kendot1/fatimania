import { describe, expect, it } from 'vitest'
import app, { createApp } from './app.js'

describe('API', () => {
  it('returns the health contract', async () => {
    const response = await app.request('/api/v1/health')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      status: 'ok',
      application: 'Fatimania',
      service: 'API',
    })
  })

  it('returns 404 for an unknown route', async () => {
    const response = await app.request('/api/v1/not-found')
    expect(response.status).toBe(404)
  })

  it('fails closed on account reads when Auth is not configured', async () => {
    expect((await app.request('/api/v1/account')).status).toBe(503)
  })

  it('returns only the verified caller’s account fields', async () => {
    const configured = createApp({
      url: 'http://127.0.0.1:15421',
      publishableKey: 'test-key',
      fetch: async () =>
        Response.json({
          id: '749de12b-ce34-4923-8455-133312c3f4c3',
          email: 'caller@example.test',
          email_confirmed_at: '2026-01-01T00:00:00Z',
          user_metadata: { student: true },
        }),
    })
    expect((await configured.request('/api/v1/account')).status).toBe(401)
    const response = await configured.request('/api/v1/account', {
      headers: { Authorization: 'Bearer synthetic' },
    })
    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(await response.json()).toEqual({
      email: 'caller@example.test',
      emailConfirmed: true,
    })
    const crossUser = await configured.request('/api/v1/account?userId=other', {
      headers: { Authorization: 'Bearer synthetic' },
    })
    expect(crossUser.status).toBe(400)
  })

  it('does not expose a settings password endpoint', async () => {
    const configured = createApp({
      url: 'https://auth.invalid',
      publishableKey: 'public-test',
    })
    expect(
      (await configured.request('/api/v1/account/password', { method: 'POST' }))
        .status,
    ).toBe(404)
  })
})
