import { describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app.js'

const id = '749de12b-ce34-4923-8455-133312c3f4c3'
const user = {
  id,
  email: 'old@example.test',
  email_confirmed_at: '2026-01-01T00:00:00Z',
}
const body = {
  currentPassword: 'password',
  newEmail: 'new@example.test',
  challenge: 'a'.repeat(43),
  flowId: '12345678',
}

describe('gated email change', () => {
  it('requires reauthentication and forwards PKCE to a fixed redirect', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
      const url = new URL(String(input))
      if (url.pathname.endsWith('/user') && !init?.method)
        return Response.json(user)
      if (url.pathname.endsWith('/token'))
        return Response.json({ access_token: 'temp', user })
      if (url.pathname.endsWith('/logout'))
        return new Response(null, { status: 204 })
      if (url.pathname.endsWith('/user') && init?.method === 'PUT') {
        expect(url.searchParams.get('redirect_to')).toBe(
          'http://localhost:5173/auth/email-change?sb_flow_id=12345678',
        )
        expect(JSON.parse(String(init.body))).toEqual({
          email: body.newEmail,
          code_challenge: body.challenge,
          code_challenge_method: 's256',
        })
        return Response.json({ ...user, new_email: body.newEmail })
      }
      throw Error('unexpected request')
    })
    const app = createApp({
      url: 'http://localhost:15421',
      publishableKey: 'public',
      emailChangeRedirectUrl: 'http://localhost:5173/auth/email-change',
      fetch,
    })
    const response = await app.request('/api/v1/account/email-change', {
      method: 'POST',
      headers: {
        authorization: 'Bearer caller',
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    })
    expect(response.status).toBe(202)
    expect(fetch).toHaveBeenCalledTimes(4)
  })
  it('does not dispatch email mutation when password verification fails', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
      const url = new URL(String(input))
      if (url.pathname.endsWith('/user')) return Response.json(user)
      return Response.json({ code: 'invalid_credentials' }, { status: 400 })
    })
    const app = createApp({
      url: 'http://localhost:15421',
      publishableKey: 'public',
      emailChangeRedirectUrl: 'http://localhost:5173/auth/email-change',
      fetch,
    })
    const response = await app.request('/api/v1/account/email-change', {
      method: 'POST',
      headers: {
        authorization: 'Bearer caller',
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    })
    expect(response.status).toBe(401)
    expect(fetch).toHaveBeenCalledTimes(2)
  })
  it('does not mount when callback configuration is unsafe', async () => {
    for (const redirect of [
      'http://evil.test/auth/email-change',
      'https://web.test/auth/email-change?next=x',
      'https://web.test/auth/email-change#',
    ]) {
      const app = createApp({
        url: 'http://localhost:15421',
        publishableKey: 'public',
        emailChangeRedirectUrl: redirect,
      })
      expect(
        (await app.request('/api/v1/account/email-change', { method: 'POST' }))
          .status,
      ).toBe(404)
    }
  })
})
