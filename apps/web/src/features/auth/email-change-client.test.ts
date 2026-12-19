/// <reference types="node" />
import { webcrypto } from 'node:crypto'
import { afterEach, expect, it, vi } from 'vitest'
import { createEmailChangeClient } from './email-change-client'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

it('uses the SDK PKCE challenge and forwards it to the account API', async () => {
  vi.stubGlobal('crypto', webcrypto)
  localStorage.clear()
  const calls: Array<{ url: string; body: unknown }> = []
  const fetcher = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input)
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    calls.push({ url, body })
    if (url.includes('/token?grant_type=refresh_token'))
      return Response.json({
        access_token: 'x',
        refresh_token: 'r',
        expires_in: 3600,
        token_type: 'bearer',
        user: { id: 'u' },
      })
    if (url === '/api/v1/account/email-change')
      return Response.json({ status: 'accepted' }, { status: 202 })
    return Response.json({
      id: 'u',
      email: 'old@example.test',
      new_email: 'new@example.test',
      aud: 'authenticated',
    })
  })
  const client = createEmailChangeClient(
    'http://localhost:15421',
    'test-key',
    fetcher,
  )
  const jwt = `${btoa('{}').replace(/=+$/, '')}.${btoa(JSON.stringify({ sub: 'u', exp: Math.floor(Date.now() / 1000) + 3600 })).replace(/=+$/, '')}.c2ln`
  const result = await client.request(
    { access_token: jwt, refresh_token: 'r' },
    'new@example.test',
    'password',
  )
  const request = calls.find(
    (call) => call.url === '/api/v1/account/email-change',
  )!
  expect(request.body).toMatchObject({
    currentPassword: 'password',
    newEmail: 'new@example.test',
    challenge: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
    flowId: expect.stringMatching(/^[a-f0-9]{32}$/),
  })
  const flowId = (request.body as { flowId: string }).flowId
  const verifier = JSON.parse(
    localStorage.getItem(
      `fatimania:http://localhost:15421/:email-change-flow-${flowId}-code-verifier`,
    )!,
  ) as string
  const digest = await webcrypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(verifier),
  )
  const challenge = btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
  expect((request.body as { challenge: string }).challenge).toBe(challenge)
  expect(result).toBe('accepted')
  expect(
    localStorage.getItem(`fatimania:http://localhost:15421/:email-change`),
  ).toBeNull()
})

it.each(['network', 'server'])(
  'keeps the verifier when the mutation outcome is unknown (%s)',
  async (failure) => {
    vi.stubGlobal('crypto', webcrypto)
    localStorage.clear()
    const fetcher = vi.fn<typeof fetch>(async (input) => {
      if (String(input) === '/api/v1/account/email-change') {
        if (failure === 'network') throw new TypeError('network')
        return Response.json({ error: 'unknown' }, { status: 503 })
      }
      return Response.json({
        id: 'u',
        email: 'old@example.test',
        aud: 'authenticated',
      })
    })
    const client = createEmailChangeClient(
      'http://localhost:15421',
      'test-key',
      fetcher,
    )
    const jwt = `${btoa('{}').replace(/=+$/, '')}.${btoa(JSON.stringify({ sub: 'u', exp: Math.floor(Date.now() / 1000) + 3600 })).replace(/=+$/, '')}.c2ln`
    expect(
      await client.request(
        { access_token: jwt, refresh_token: 'r' },
        'new@example.test',
        'password',
      ),
    ).toBe('unknown')
    expect(
      Object.keys(localStorage).some((key) => key.includes('code-verifier')),
    ).toBe(true)
  },
)
