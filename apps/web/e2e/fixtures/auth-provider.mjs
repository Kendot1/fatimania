import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto'

export const origin = 'http://127.0.0.1:5179'
export const publishableKey = 'sb_publishable_FatimaniaSyntheticChromium'
const issuer = origin + '/auth/v1'

const registrationAddress = 'fatimania-e2e-register@example.test'
const recoveryAddress = 'fatimania-e2e-recover@example.test'
const recoveryInitialPassword = 'synthetic-recovery-before-2026'
const timestamp = '2026-01-01T00:00:00Z'
const parts = (value) =>
  Buffer.from(JSON.stringify(value)).toString('base64url')

export function createFixtureProvider() {
  const { privateKey, publicKey } = generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
  })
  const kid = randomUUID()
  const jwks = {
    keys: [
      { ...publicKey.export({ format: 'jwk' }), kid, alg: 'ES256', use: 'sig' },
    ],
  }
  const accounts = new Map()
  const pending = new Map()
  const mail = new Map()
  const sessions = new Map()
  let counts
  reset()

  function reset() {
    accounts.clear()
    pending.clear()
    mail.clear()
    sessions.clear()
    counts = { signup: 0, recovery: 0, exchange: 0, update: 0, logout: 0 }
    accounts.set(recoveryAddress, {
      user: user(recoveryAddress, true),
      password: recoveryInitialPassword,
    })
  }

  function user(email, confirmed = false) {
    return {
      id: randomUUID(),
      aud: 'authenticated',
      role: 'authenticated',
      email,
      ...(confirmed ? { email_confirmed_at: timestamp } : {}),
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: {},
      created_at: timestamp,
    }
  }

  function json(data, status = 200) {
    return Response.json(data, {
      status,
      headers: { 'Cache-Control': 'no-store' },
    })
  }

  function denied() {
    return json(
      { code: 'fixture_request_rejected', msg: 'Fixture request rejected' },
      400,
    )
  }

  function noSession() {
    return json({ code: 'session_not_found', msg: 'No fixture session' }, 401)
  }

  function session(account, method) {
    const now = Math.floor(Date.now() / 1000)
    const payload = {
      sub: account.user.id,
      aud: 'authenticated',
      role: 'authenticated',
      iss: issuer,
      session_id: randomUUID(),
      exp: now + 1800,
      iat: now,
      amr: [{ method, timestamp: now }],
    }
    const input =
      parts({ alg: 'ES256', kid, typ: 'JWT' }) + '.' + parts(payload)
    // An honest, ephemeral test issuer. Only this listener serves its public key.
    const signature = sign('sha256', Buffer.from(input), {
      key: privateKey,
      dsaEncoding: 'ieee-p1363',
    })
    const token = input + '.' + signature.toString('base64url')
    sessions.set(token, { account, method })
    return json({
      user: account.user,
      access_token: token,
      token_type: 'bearer',
      expires_in: 1800,
      refresh_token: randomUUID(),
    })
  }

  function prepareMail(url, body, account, purpose) {
    const requested = url.searchParams.get('redirect_to')
    if (!requested) return false
    let redirect
    try {
      redirect = new URL(requested)
    } catch {
      return false
    }
    const path = purpose === 'signup' ? '/auth/confirm' : '/reset-password'
    if (
      redirect.origin !== origin ||
      redirect.pathname !== path ||
      redirect.username ||
      redirect.password ||
      redirect.hash ||
      !/^[A-Za-z0-9_-]{8,64}$/.test(
        redirect.searchParams.get('sb_flow_id') ?? '',
      ) ||
      !/^[A-Za-z0-9_-]{43}$/.test(body.code_challenge ?? '') ||
      typeof body.code_challenge_method !== 'string' ||
      body.code_challenge_method.toLowerCase() !== 's256'
    )
      return false
    const code = randomUUID()
    pending.set(code, {
      account,
      challenge: body.code_challenge,
      purpose,
      expiresAt: Date.now() + 5 * 60_000,
    })
    redirect.searchParams.set('code', code)
    redirect.searchParams.set('type', purpose)
    mail.set(purpose, redirect.toString())
    return true
  }

  async function handle(request) {
    const url = new URL(request.url)
    const { pathname } = url
    const { method } = request
    if (url.origin !== origin) return denied()
    if (method === 'GET' && pathname === '/__qa/ready')
      return json({ fixture: 'fatimania-auth-chromium' })
    if (method === 'POST' && pathname === '/__qa/reset') {
      reset()
      return json({ ok: true })
    }
    if (method === 'GET' && pathname === '/__qa/counts') return json(counts)
    if (method === 'GET' && pathname.startsWith('/__qa/open-mail/')) {
      const destination = mail.get(pathname.split('/').at(-1))
      return destination
        ? new Response(null, {
            status: 302,
            headers: { Location: destination, 'Cache-Control': 'no-store' },
          })
        : json({ error: 'No synthetic message' }, 404)
    }

    if (request.headers.get('apikey') !== publishableKey) return denied()
    if (method === 'GET' && pathname === '/auth/v1/.well-known/jwks.json')
      return json(jwks)
    const token = request.headers.get('authorization')?.replace(/^Bearer /i, '')
    const active = sessions.get(token)
    if (method === 'GET' && pathname === '/auth/v1/user')
      return active ? json(active.account.user) : noSession()
    if (method === 'POST' && pathname === '/auth/v1/logout') {
      if (!active || url.searchParams.get('scope') !== 'local')
        return noSession()
      sessions.delete(token)
      counts.logout++
      return new Response(null, { status: 204 })
    }

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') return denied()
    if (method === 'POST' && pathname === '/auth/v1/signup') {
      counts.signup++
      if (
        body.email !== registrationAddress ||
        typeof body.password !== 'string' ||
        Array.from(body.password).length < 12
      )
        return denied()
      const account = { user: user(body.email), password: body.password }
      if (!prepareMail(url, body, account, 'signup')) return denied()
      accounts.set(body.email, account)
      return json(account.user)
    }
    if (method === 'POST' && pathname === '/auth/v1/recover') {
      counts.recovery++
      const account = accounts.get(body.email)
      if (!account || !prepareMail(url, body, account, 'recovery'))
        return denied()
      return json({})
    }
    if (method === 'POST' && pathname === '/auth/v1/token') {
      if (url.searchParams.get('grant_type') === 'password') {
        const account = accounts.get(body.email)
        if (
          !account?.user.email_confirmed_at ||
          account.password !== body.password
        )
          return denied()
        return session(account, 'password')
      }
      if (url.searchParams.get('grant_type') === 'pkce') {
        counts.exchange++
        const delivered = pending.get(body.auth_code)
        if (
          !delivered ||
          delivered.expiresAt <= Date.now() ||
          typeof body.code_verifier !== 'string' ||
          createHash('sha256')
            .update(body.code_verifier)
            .digest('base64url') !== delivered.challenge
        )
          return denied()
        pending.delete(body.auth_code)
        if (delivered.purpose === 'signup') {
          delivered.account.user.email_confirmed_at = timestamp
          return session(delivered.account, 'email/signup')
        }
        return session(delivered.account, 'recovery')
      }
    }
    if (method === 'PUT' && pathname === '/auth/v1/user') {
      if (
        active?.method !== 'recovery' ||
        typeof body.password !== 'string' ||
        Array.from(body.password).length < 12
      )
        return denied()
      counts.update++
      active.account.password = body.password
      for (const [other, value] of sessions) {
        if (other !== token && value.account === active.account)
          sessions.delete(other)
      }
      return json(active.account.user)
    }
    return json({ error: 'No fixture operation' }, 404)
  }

  return { handle }
}
