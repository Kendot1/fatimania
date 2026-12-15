import { describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app.js'

const account = '/api/v1/account'
const emailChange = `${account}/email-change`
const userPath = '/auth/v1/user'
const passwordPath = '/auth/v1/token?grant_type=password'
const logoutPath = '/auth/v1/logout?scope=local'
const owner = { id: '749de12b-ce34-4923-8455-133312c3f4c3', email: 'owner@example.test', email_confirmed_at: '2026-01-01T00:00:00Z' }
const other = { ...owner, id: 'e161a80f-3d00-4273-aa79-5f1be5152ee7', email: 'other@example.test' }
const adminPath = `/auth/v1/admin/users/${owner.id}`
const currentPassword = 'Literal space & u012f!'
const deletion = { currentPassword, confirmDeletion: true }
const newEmail = 'next@example.test'
const email = { currentPassword, newEmail }
const fail = (status: number, code = 'private_error') =>
  Response.json({ code, message: 'private provider detail' }, { status })

function fixture(overrides: {
  password?: () => Response
  logout?: () => Response
  remove?: () => Response
  update?: () => Response
  auth?: () => Response
  admin?: boolean
} = {}) {
  let deleted = false
  const calls: Array<{ method: string; path: string; authorization: string | null; key: string | null; body: unknown }> = []
  const provider = vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input))
    expect(url.origin).toBe('https://auth.invalid')
    const path = url.pathname + url.search
    const method = init?.method ?? 'GET'
    const headers = new Headers(init?.headers)
    const authorization = headers.get('authorization')
    const key = headers.get('apikey')
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
    calls.push({ method, path, authorization, key, body })
    if (method === 'GET' && path === userPath) {
      if (authorization === 'Bearer other-token') return Response.json(other)
      return overrides.auth?.() ?? (deleted ? fail(403) : Response.json(owner))
    }
    if (path === passwordPath) return overrides.password?.() ?? Response.json({ access_token: 'temporary', token_type: 'bearer', expires_in: 3600, refresh_token: 'temporary-refresh', user: owner })
    if (path === logoutPath) return overrides.logout?.() ?? new Response(null, { status: 204 })
    if (path === adminPath && method === 'DELETE') {
      if (overrides.remove) return overrides.remove()
      deleted = true
      return Response.json({})
    }
    if (path === userPath && method === 'PUT') return overrides.update?.() ?? Response.json({ ...owner, new_email: newEmail })
    throw new Error(`Unexpected synthetic provider request: ${method} ${path}`)
  })
  const app = createApp({ url: 'https://auth.invalid', publishableKey: 'public-test', ...(overrides.admin === false ? {} : { serviceRoleKey: 'admin-test' }), fetch: provider })
  const request = (method: string, path: string, body?: unknown, token: string | null = 'owner-token') => app.request(path, {
    method,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return { request, calls }
}

async function expectError(response: Response, status: number, error: string) {
  expect(response.status).toBe(status)
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(await response.json()).toEqual({ error })
}

const operations = [
  { method: 'POST', path: emailChange, body: email },
  { method: 'DELETE', path: account, body: deletion },
]

describe.each(operations)('$method $path', ({ method, path, body }) => {
  it('rejects anonymous requests without calling Auth', async () => {
    const f = fixture()
    await expectError(await f.request(method, path, body, null), 401, 'Unauthorized')
    expect(f.calls).toEqual([])
  })

  it.each([401, 403, 500])('denies provider-rejected sessions before reauthentication (%s)', async (status) => {
    const f = fixture({ auth: () => fail(status) })
    await expectError(await f.request(method, path, body), status === 500 ? 503 : 401,
      status === 500 ? 'Authentication unavailable' : 'Unauthorized')
    expect(f.calls.map(({ path }) => path)).toEqual([userPath])
  })

  it.each([
    { ...body, userId: other.id },
    { ...body, currentPassword: 'short' },
    { ...body, currentPassword: `${currentPassword}\u000a` },
    { ...body, currentPassword: `${currentPassword}\u007f` },
    { ...body, currentPassword: 'a'.repeat(129) },
    { ...body, currentPassword: undefined },
  ])('rejects invalid inputs without password verification', async (invalid) => {
    const f = fixture()
    await expectError(await f.request(method, path, invalid), 400, 'Invalid request')
    expect(f.calls.map(({ path }) => path)).toEqual([userPath])
  })

  it('rejects caller-supplied query targets', async () => {
    const f = fixture()
    await expectError(await f.request(method, `${path}?userId=${other.id}`, body), 400, 'Invalid request')
    expect(f.calls.map(({ path }) => path)).toEqual([userPath])
  })

  it('rejects an incorrect password without invoking a mutation', async () => {
    const f = fixture({ password: () => fail(400, 'invalid_credentials') })
    await expectError(await f.request(method, path, body), 401, 'Reauthentication failed')
    expect(f.calls.map(({ path }) => path)).toEqual([userPath, passwordPath])
    expect(f.calls[1]?.body).toStrictEqual({ email: owner.email, password: currentPassword })
  })

  it('cleans up a mismatched account session without mutating either user', async () => {
    const f = fixture({ password: () => Response.json({ access_token: 'temporary', user: other }) })
    await expectError(await f.request(method, path, body), 401, 'Reauthentication failed')
    expect(f.calls.map(({ path }) => path)).toEqual([userPath, passwordPath, logoutPath])
    expect(f.calls[2]?.authorization).toBe('Bearer temporary')
  })

  it('fails closed when local cleanup is unavailable', async () => {
    const f = fixture({ logout: () => fail(500) })
    await expectError(await f.request(method, path, body), 503, 'Account operation unavailable')
    expect(f.calls.map(({ path }) => path)).toEqual([userPath, passwordPath, logoutPath])
    expect((await f.request('GET', account)).status).toBe(200)
  })

  it('does not report provider throttling as an incorrect password or leak provider details', async () => {
    const f = fixture({ password: () => fail(429) })
    await expectError(await f.request(method, path, body), 429, 'Too many requests. Try again later.')
    expect(f.calls.map(({ path }) => path)).toEqual([userPath, passwordPath])
  })
})

describe('account email change', () => {
  it('requests native pending email with the original caller bearer after local cleanup', async () => {
    const f = fixture({ admin: false })
    const response = await f.request('POST', emailChange, email)
    expect(response.status).toBe(202)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ status: 'accepted' })
    expect(f.calls.map(({ path }) => path)).toEqual([userPath, passwordPath, logoutPath, userPath])
    expect(f.calls[2]).toMatchObject({ method: 'POST', authorization: 'Bearer temporary', key: 'public-test' })
    expect(f.calls[3]).toMatchObject({ method: 'PUT', authorization: 'Bearer owner-token', key: 'public-test', body: { email: newEmail } })
    const read = await f.request('GET', account)
    expect(await read.json()).toEqual({ email: owner.email, emailConfirmed: true })
  })

  it('does not expose whether the requested address is already registered', async () => {
    const f = fixture({ update: () => fail(422, 'email_exists') })
    const response = await f.request('POST', emailChange, email)
    expect(response.status).toBe(202)
    expect(await response.json()).toEqual({ status: 'accepted' })
  })

  it('reports a native provider failure without exposing its body', async () => {
    const f = fixture({ update: () => fail(500) })
    await expectError(await f.request('POST', emailChange, email), 503, 'Account operation failed')
  })

  it('denies mutation if the caller session is rejected by the native endpoint', async () => {
    const f = fixture({ update: () => fail(403, 'session_not_found') })
    await expectError(await f.request('POST', emailChange, email), 401, 'Unauthorized')
  })
})

describe('account deletion', () => {
  it.each([undefined, false, 'true'])('requires explicit boolean confirmation (%s)', async (confirmDeletion) => {
    const f = fixture()
    await expectError(await f.request('DELETE', account, { currentPassword, confirmDeletion }), 400, 'Invalid request')
    expect(f.calls.map(({ path }) => path)).toEqual([userPath])
  })

  it('fails closed if privileged deletion is not configured', async () => {
    const f = fixture({ admin: false })
    await expectError(await f.request('DELETE', account, deletion), 503, 'Account operation unavailable')
    expect(f.calls.map(({ path }) => path)).toEqual([userPath])
  })

  it('hard-deletes only the verified caller and denies the now-revoked bearer, but not another session', async () => {
    const f = fixture()
    expect((await f.request('GET', account)).status).toBe(200)
    const response = await f.request('DELETE', account, deletion)
    expect(response.status).toBe(204)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.text()).toBe('')
    expect(f.calls.map(({ path }) => path)).toEqual([userPath, userPath, passwordPath, logoutPath, userPath, adminPath])
    expect(f.calls[5]).toMatchObject({ method: 'DELETE', authorization: 'Bearer admin-test', key: 'admin-test', body: { should_soft_delete: false } })
    await expectError(await f.request('DELETE', account, deletion), 401, 'Unauthorized')
    await expectError(await f.request('POST', emailChange, email), 401, 'Unauthorized')
    expect((await f.request('GET', account)).status).toBe(401)
    expect((await f.request('GET', account, undefined, 'other-token')).status).toBe(200)
    expect(f.calls.filter(({ method }) => method === 'DELETE')).toHaveLength(1)
  })

  it('does not hard-delete if the caller session was revoked during reauthentication', async () => {
    const auth = vi.fn().mockImplementationOnce(() => Response.json(owner)).mockImplementationOnce(() => fail(403))
    const f = fixture({ auth })
    await expectError(await f.request('DELETE', account, deletion), 401, 'Unauthorized')
    expect(f.calls.map(({ path }) => path)).toEqual([userPath, passwordPath, logoutPath, userPath])
  })

  it('reports a definitive provider refusal as failure', async () => {
    const f = fixture({ remove: () => fail(403) })
    await expectError(await f.request('DELETE', account, deletion), 503, 'Account operation failed')
    expect(f.calls.at(-1)?.path).toBe(adminPath)
  })

  it.each([
    ['upstream failure', () => fail(502)],
    ['transport failure', () => { throw new TypeError('private provider detail') }],
    ['unconfirmed success payload', () => Response.json({ unexpected: true })],
  ] as const)('reports unknown outcome rather than success or retry (%s)', async (_name, remove) => {
    const f = fixture({ remove })
    await expectError(await f.request('DELETE', account, deletion), 503, 'Account outcome unknown')
    expect(f.calls.filter(({ path }) => path === adminPath)).toHaveLength(1)
  })
})
