import { describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app.js'

const account = '/api/v1/account'
const userPath = '/auth/v1/user'
const passwordPath = '/auth/v1/token?grant_type=password'
const logoutPath = '/auth/v1/logout?scope=local'
const owner = {
  id: '749de12b-ce34-4923-8455-133312c3f4c3',
  email: 'owner@example.test',
  email_confirmed_at: '2026-01-01T00:00:00Z',
}
const other = {
  ...owner,
  id: 'e161a80f-3d00-4273-aa79-5f1be5152ee7',
  email: 'other@example.test',
}
const adminPath = `/auth/v1/admin/users/${owner.id}`
const currentPassword = 'Literal space & u012f!'
const deletion = { currentPassword, confirmDeletion: true }
const fail = (status: number, code = 'private_error') =>
  Response.json({ code, message: 'private provider detail' }, { status })

function fixture(
  overrides: {
    password?: (version: string | null) => Response
    logout?: () => Response
    remove?: () => Response
    update?: () => Response
    auth?: () => Response
    admin?: boolean
    redirect?: string | null
  } = {},
) {
  let deleted = false
  const calls: Array<{
    method: string
    path: string
    authorization: string | null
    key: string | null
    body: unknown
  }> = []
  const provider = vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input))
    expect(url.origin).toBe('https://auth.invalid')
    const path = url.pathname + url.search
    const method = init?.method ?? 'GET'
    const headers = new Headers(init?.headers)
    const authorization = headers.get('authorization')
    const key = headers.get('apikey')
    const body: unknown =
      typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
    calls.push({ method, path, authorization, key, body })
    if (method === 'GET' && path === userPath) {
      if (authorization === 'Bearer other-token') return Response.json(other)
      return overrides.auth?.() ?? (deleted ? fail(403) : Response.json(owner))
    }
    if (path === passwordPath) {
      const version = headers.get('x-supabase-api-version')
      return (
        overrides.password?.(version) ??
        Response.json({
          access_token: 'temporary',
          token_type: 'bearer',
          expires_in: 3600,
          refresh_token: 'temporary-refresh',
          user: owner,
        })
      )
    }
    if (path === logoutPath)
      return overrides.logout?.() ?? new Response(null, { status: 204 })
    if (path === adminPath && method === 'DELETE') {
      if (overrides.remove) return overrides.remove()
      deleted = true
      return Response.json({})
    }
    if (url.pathname === userPath && method === 'PUT')
      return overrides.update?.() ?? Response.json(owner)
    throw new Error(`Unexpected synthetic provider request: ${method} ${path}`)
  })
  const config = {
    url: 'https://auth.invalid',
    publishableKey: 'public-test',
    ...(overrides.admin === false ? {} : { serviceRoleKey: 'admin-test' }),
    fetch: provider,
  }
  const app = createApp(config)
  const request = (
    method: string,
    path: string,
    body?: unknown,
    token: string | null = 'owner-token',
  ) =>
    app.request(path, {
      method,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  return { request, calls }
}

async function expectError(response: Response, status: number, error: string) {
  expect(response.status).toBe(status)
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(await response.json()).toEqual({ error })
}

const operations = [{ method: 'DELETE', path: account, body: deletion }]

describe.each(operations)('$method $path', ({ method, path, body }) => {
  it('rejects anonymous requests without calling Auth', async () => {
    const f = fixture()
    await expectError(
      await f.request(method, path, body, null),
      401,
      'Unauthorized',
    )
    expect(f.calls).toEqual([])
  })

  it.each([401, 403, 500])(
    'denies provider-rejected sessions before reauthentication (%s)',
    async (status) => {
      const f = fixture({ auth: () => fail(status) })
      await expectError(
        await f.request(method, path, body),
        status === 500 ? 503 : 401,
        status === 500 ? 'Authentication unavailable' : 'Unauthorized',
      )
      expect(f.calls.map(({ path }) => path)).toEqual([userPath])
    },
  )

  it.each([
    { ...body, userId: other.id },
    { ...body, currentPassword: '' },
    { ...body, currentPassword: 123 },
    { ...body, currentPassword: undefined },
  ])(
    'rejects invalid inputs without password verification',
    async (invalid) => {
      const f = fixture()
      await expectError(
        await f.request(method, path, invalid),
        400,
        'Invalid request',
      )
      expect(f.calls.map(({ path }) => path)).toEqual([userPath])
    },
  )

  it.each(['short', ' spaces\t\n\u007f ', 'a'.repeat(129)])(
    'passes an existing password byte-for-byte to GoTrue (%j)',
    async (literalPassword) => {
      const f = fixture()
      const response = await f.request(method, path, {
        ...body,
        currentPassword: literalPassword,
      })
      expect(response.status).toBe(method === 'POST' ? 202 : 204)
      expect(f.calls[1]?.body).toStrictEqual({
        email: owner.email,
        password: literalPassword,
      })
    },
  )

  it('rejects caller-supplied query targets', async () => {
    const f = fixture()
    await expectError(
      await f.request(method, `${path}?userId=${other.id}`, body),
      400,
      'Invalid request',
    )
    expect(f.calls.map(({ path }) => path)).toEqual([userPath])
  })

  it.each(['invalid_credentials', 'email_not_confirmed'])(
    'rejects a provider credential denial (%s) without invoking a mutation',
    async (code) => {
      const f = fixture({
        password: (version) =>
          version === '2024-01-01'
            ? fail(400, code)
            : Response.json(
                { code: 400, error_code: code, msg: 'private provider detail' },
                { status: 400 },
              ),
      })
      await expectError(
        await f.request(method, path, body),
        401,
        'Reauthentication failed',
      )
      expect(f.calls.map(({ path }) => path)).toEqual([userPath, passwordPath])
      expect(f.calls[1]?.body).toStrictEqual({
        email: owner.email,
        password: currentPassword,
      })
    },
  )

  it('handles a legacy GoTrue error without treating unrelated provider errors as credential denial', async () => {
    const legacy = (errorCode: string) =>
      Response.json(
        { code: 400, error_code: errorCode, msg: 'private provider detail' },
        { status: 400 },
      )
    await expectError(
      await fixture({ password: () => legacy('invalid_credentials') }).request(
        method,
        path,
        body,
      ),
      401,
      'Reauthentication failed',
    )
    await expectError(
      await fixture({ password: () => legacy('validation_failed') }).request(
        method,
        path,
        body,
      ),
      503,
      'Account operation unavailable',
    )
  })

  it('cleans up a mismatched account session without mutating either user', async () => {
    const f = fixture({
      password: () => Response.json({ access_token: 'temporary', user: other }),
    })
    await expectError(
      await f.request(method, path, body),
      401,
      'Reauthentication failed',
    )
    expect(f.calls.map(({ path }) => path)).toEqual([
      userPath,
      passwordPath,
      logoutPath,
    ])
    expect(f.calls[2]?.authorization).toBe('Bearer temporary')
  })

  it('fails closed when local cleanup is unavailable', async () => {
    const f = fixture({ logout: () => fail(500) })
    await expectError(
      await f.request(method, path, body),
      503,
      'Account operation unavailable',
    )
    expect(f.calls.map(({ path }) => path)).toEqual([
      userPath,
      passwordPath,
      logoutPath,
    ])
    expect((await f.request('GET', account)).status).toBe(200)
  })

  it('does not report provider throttling as an incorrect password or leak provider details', async () => {
    const f = fixture({ password: () => fail(429) })
    await expectError(
      await f.request(method, path, body),
      429,
      'Too many requests. Try again later.',
    )
    expect(f.calls.map(({ path }) => path)).toEqual([userPath, passwordPath])
  })
})

describe('email change release gate', () => {
  it('does not expose the mutation even with a configured callback and valid challenge', async () => {
    const f = fixture()
    expect(
      (
        await f.request('POST', '/api/v1/account/email-change', {
          currentPassword: 'x',
          newEmail: 'next@example.test',
        })
      ).status,
    ).toBe(404)
    expect(f.calls).toEqual([])
  })
})

describe('account route scope', () => {
  it('does not expose settings password change', async () => {
    const f = fixture()
    expect(
      (
        await f.request('POST', `${account}/password`, {
          currentPassword,
          newPassword: currentPassword,
        })
      ).status,
    ).toBe(404)
    expect(f.calls).toEqual([])
  })

  it.each(operations)(
    'fails closed without Auth configuration ($method $path)',
    async ({ method, path, body }) => {
      const response = await createApp().request(path, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer owner-token',
        },
        body: JSON.stringify(body),
      })
      await expectError(response, 503, 'Authentication unavailable')
    },
  )

  it('does not expose settings password change', async () => {
    const f = fixture()
    expect(
      (
        await f.request('POST', `${account}/password`, {
          currentPassword,
          newPassword: currentPassword,
        })
      ).status,
    ).toBe(404)
    expect(f.calls).toEqual([])
  })
})

describe('account deletion', () => {
  it.each([undefined, false, 'true'])(
    'requires explicit boolean confirmation (%s)',
    async (confirmDeletion) => {
      const f = fixture()
      await expectError(
        await f.request('DELETE', account, {
          currentPassword,
          confirmDeletion,
        }),
        400,
        'Invalid request',
      )
      expect(f.calls.map(({ path }) => path)).toEqual([userPath])
    },
  )

  it('fails closed if privileged deletion is not configured', async () => {
    const f = fixture({ admin: false })
    await expectError(
      await f.request('DELETE', account, deletion),
      503,
      'Account operation unavailable',
    )
    expect(f.calls.map(({ path }) => path)).toEqual([userPath])
  })

  it('hard-deletes only the verified caller and denies the now-revoked bearer, but not another session', async () => {
    const f = fixture()
    expect((await f.request('GET', account)).status).toBe(200)
    const response = await f.request('DELETE', account, deletion)
    expect(response.status).toBe(204)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.text()).toBe('')
    expect(f.calls.map(({ path }) => path)).toEqual([
      userPath,
      userPath,
      passwordPath,
      logoutPath,
      userPath,
      adminPath,
    ])
    expect(f.calls[5]).toMatchObject({
      method: 'DELETE',
      authorization: 'Bearer admin-test',
      key: 'admin-test',
      body: { should_soft_delete: false },
    })
    await expectError(
      await f.request('DELETE', account, deletion),
      401,
      'Unauthorized',
    )
    expect(
      (
        await f.request('POST', '/api/v1/account/email-change', {
          currentPassword: 'x',
          newEmail: 'next@example.test',
        })
      ).status,
    ).toBe(404)
    expect((await f.request('GET', account)).status).toBe(401)
    expect(
      (await f.request('GET', account, undefined, 'other-token')).status,
    ).toBe(200)
    expect(f.calls.filter(({ method }) => method === 'DELETE')).toHaveLength(1)
  })

  it('does not hard-delete if the caller session was revoked during reauthentication', async () => {
    const auth = vi
      .fn()
      .mockImplementationOnce(() => Response.json(owner))
      .mockImplementationOnce(() => fail(403))
    const f = fixture({ auth })
    await expectError(
      await f.request('DELETE', account, deletion),
      401,
      'Unauthorized',
    )
    expect(f.calls.map(({ path }) => path)).toEqual([
      userPath,
      passwordPath,
      logoutPath,
      userPath,
    ])
  })

  it('reports a definitive provider refusal as failure', async () => {
    const f = fixture({ remove: () => fail(403) })
    await expectError(
      await f.request('DELETE', account, deletion),
      503,
      'Account operation failed',
    )
    expect(f.calls.at(-1)?.path).toBe(adminPath)
  })

  it.each([
    ['upstream failure', () => fail(502)],
    [
      'transport failure',
      () => {
        throw new TypeError('private provider detail')
      },
    ],
    ['unconfirmed success payload', () => Response.json({ unexpected: true })],
  ] as const)(
    'reports unknown outcome rather than success or retry (%s)',
    async (_name, remove) => {
      const f = fixture({ remove })
      await expectError(
        await f.request('DELETE', account, deletion),
        503,
        'Account outcome unknown',
      )
      expect(f.calls.filter(({ path }) => path === adminPath)).toHaveLength(1)
    },
  )
})
