import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import http from 'node:http'
import { spawn, spawnSync } from 'node:child_process'
import { createHash, generateKeyPairSync, randomBytes, randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'

const ROOT = '/opt/t004/payload'
const TMP = '/fixture'
const HELPER = '/opt/t004/bin/pg_controldata'
const SOCKET = TMP + '/pgsock'
const DATA = TMP + '/pgdata'
const PORT = Object.freeze({ relay: 49160, auth: 49161, rest: 49162, mail: 49163, smtp: 49164, pg: 5432 })
const ORIGIN = 'http://127.0.0.1:' + PORT.relay
const ISSUER = ORIGIN + '/auth/v1'
const REDIRECT = ORIGIN + '/fixture-confirmed'
const BOOT = 'postgres'
const AUTH = 'supabase_auth_admin'
const REST = 'fatimania_qa_authenticator'
const HEAD = '3b84583dcd1457cd7f035c9e1d4561b73a4a53b6'
const LOCK = 'cf299a2329eb52015af8f1ee200c7a41bad7be17'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const HEX = /^[0-9a-f]{64}$/
const JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/
const CONTROL = /^[1-9][0-9]{0,19}$/
const ENV = Object.freeze({ HOME: TMP + '/home', TMPDIR: TMP + '/work', PATH: '/usr/bin:/bin', LANG: 'C.UTF-8', LC_ALL: 'C' })
const PINS = Object.freeze({
  'container-bootstrap.sql': '873428d585b4f7d1426845b059ed32ab473e8f7df04447ee1cc62c07d2c46b1c',
  'postgrest-own-row-fixture.sql': '8aec6abfd78775d4f240b7e7bdaf47169ae752f438edc54698aa4c8c18fa5c1a',
  'seed-owned-markers.sql': 'f2ca12e62b6a9bcae605a0123182a5aada164c0620aaba36a36ed2f0d2f9c81c',
})
const Q = Object.freeze({
  anon: 'R01-anonymous-denied', before: 'R02-three-live-own', narrow: 'R03-cross-owner-and-hidden-denied',
  logout: 'R04-target-local-logout', after: 'R05-unexpired-target-denied', controls: 'R06-two-controls-remain-live',
})
const metadataPath = path.join(ROOT, 'stage-receipt.json')
const remaining = []
let listener
let phase = 'boundary'
let approved = false
let terminating = false
const ok = (condition) => { if (!condition) throw new Error('fixture condition failed') }
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const sha = (raw) => createHash('sha256').update(raw).digest('hex')
const wrap = (status, headers, bytes) => ({ status, headers, bytes })
const bodyJSON = (r) => JSON.parse(r.bytes.toString('utf8'))
const envFile = (name) => path.join(ROOT, name)
const safeSubject = (id) => typeof id === 'string' && UUID.test(id) && id !== '00000000-0000-0000-0000-000000000000'

function mountState() {
  return new Map(fs.readFileSync('/proc/self/mountinfo', 'ascii').trim().split('\n').map((row) => {
    const s = row.split(' ')
    return [s[4], { opts: new Set(s[5].split(',')), kind: s[s.indexOf('-') + 1] }]
  }))
}
function procStatus(pid = 'self') {
  return Object.fromEntries(fs.readFileSync('/proc/' + pid + '/status', 'ascii').trim().split('\n').map((s) => {
    const i = s.indexOf(':'); return [s.slice(0, i), s.slice(i + 1).trim()]
  }))
}
function pids() {
  return fs.readdirSync('/proc').filter((s) => /^[1-9][0-9]*$/.test(s)).map(Number)
}
function assertInside(initial) {
  const newp = procStatus()
  ok(process.platform === 'linux' && process.arch === 'x64' && process.version === 'v24.24.0'
    && process.pid === 1 && process.getuid() === 1000 && process.geteuid() === 1000
    && process.getgid() === 1000 && process.getegid() === 1000
    && process.getgroups().every((g) => g === 1000) && newp.NoNewPrivs === '1'
    && ['CapInh', 'CapPrm', 'CapEff', 'CapBnd', 'CapAmb'].every((k) => /^0+$/.test(newp[k])))
  const m = mountState(), f = m.get(TMP)
  const st = fs.lstatSync(TMP)
  ok(m.get('/').opts.has('ro') && f.kind === 'tmpfs'
    && ['rw', 'nosuid', 'nodev', 'noexec'].every((k) => f.opts.has(k))
    && st.isDirectory() && st.uid === 1000 && st.gid === 1000 && (st.mode & 0o777) === 0o700
    && !fs.existsSync('/var/run/docker.sock') && !fs.existsSync('/run/docker.sock')
    && !fs.existsSync('/run/secrets') && !fs.existsSync('/run/host'))
  const net = os.networkInterfaces()
  ok(Object.keys(net).length === 1 && Array.isArray(net.lo)
    && net.lo.some((n) => n.address === '127.0.0.1')
    && net.lo.every((n) => n.internal && ['127.0.0.1', '::1'].includes(n.address)))
  for (const [file, col, skip] of [['route', 0, 1], ['ipv6_route', -1, 0]]) {
    const name = '/proc/net/' + file
    if (file === 'ipv6_route' && !fs.existsSync(name)) continue
    const lines = fs.readFileSync(name, 'ascii').trim().split('\n').slice(skip)
    ok(lines.every((s) => !s.trim() || s.trim().split(/\s+/).at(col) === 'lo'))
  }
  if (initial) {
    ok(pids().length === 1 && pids()[0] === 1 && fs.readdirSync(TMP).length === 0)
    ok(netListeners().size === 0 && unixListeners().length === 0)
  }
}

function exactPath(relative) {
  ok(typeof relative === 'string' && relative.length <= 440 && !/[\x00-\x1f\x7f\\]/.test(relative)
    && !relative.startsWith('/') && relative.split('/').every((p) => p !== '' && p !== '..' && p !== '.'))
  return path.join(ROOT, relative)
}
function evalSourceTree() {
  const meta = JSON.parse(fs.readFileSync(metadataPath, 'utf8'))
  ok(meta.schema === 'fatimania-t004-stage-v2' && meta.head === HEAD && meta.lockBlob === LOCK && HEX.test(meta.helperSHA256)
    && Array.isArray(meta.files) && meta.files.length > 25 && meta.files.length < 75000)
  const map = new Map()
  let total = 0
  function collect(base) {
    for (const name of fs.readdirSync(base).sort()) {
      const absolute = path.join(base, name)
      if (absolute === metadataPath) continue
      const rel = path.relative(ROOT, absolute)
      ok(absolute === exactPath(rel))
      const ss = fs.lstatSync(absolute)
      ok(ss.uid === 0 && ss.gid === 0 && (ss.isSymbolicLink() || !(ss.mode & 0o7022)))
      if (ss.isDirectory()) {
        ok((ss.mode & 0o777) === 0o755)
        map.set(rel, ['dir', 0o755])
        collect(absolute)
      } else if (ss.isSymbolicLink()) {
        const target = fs.readlinkSync(absolute)
        ok(!path.isAbsolute(target) && fs.realpathSync(absolute).startsWith(ROOT + '/'))
        map.set(rel, ['link', target])
      } else {
        ok(ss.isFile() && ss.nlink === 1 && ss.size <= 280 * 1024 * 1024)
        total += ss.size
        ok(total <= 3 * 1024 * 1024 * 1024)
        map.set(rel, ['file', sha(fs.readFileSync(absolute)), ss.size, ss.mode & 0o777])
      }
    }
  }
  collect(ROOT)
  ok(meta.files.length === map.size && new Set(meta.files.map((row) => row[0])).size === map.size)
  for (const [name, ...entry] of meta.files) ok(JSON.stringify(map.get(name)) === JSON.stringify(entry))
  for (const [name, digest] of Object.entries(PINS)) ok(map.get(name)?.[1] === digest)
  for (const name of ['native/database/bin/initdb', 'native/database/bin/postgres',
    'native/database/bin/psql', 'native/auth/bin/auth', 'native/rest/bin/postgrest',
    'native/mail/bin/mailpit', 'fatimania/apps/api/dist/app.js']) {
    ok(map.has(name))
    const actual = fs.realpathSync(exactPath(name))
    const family = name.startsWith('native/') ? name.split('/').slice(0,2).join('/') : 'fatimania/apps/api'
    ok(actual.startsWith(ROOT + '/' + family + '/') && fs.statSync(actual).isFile()
      && (!name.startsWith('native/') || (fs.statSync(actual).mode & 0o111) !== 0))
  }
  return meta
}
function privateRun(binary, args = [], opts = {}) {
  ok(!terminating && opts.scope === 'owned')
  const { input, env = ENV, timeout = 18000 } = opts
  const r = spawnSync(binary, args, { input, env, cwd: TMP, encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'], timeout, killSignal: 'SIGKILL', maxBuffer: 512 * 1024 })
  ok(!r.error && r.signal === null && r.status === 0 && typeof r.stdout === 'string')
  if (opts.strictStderr) ok(r.stderr === '')
  return r.stdout
}
function helperABI(digest) {
  const st = fs.lstatSync(HELPER), bytes = fs.readFileSync(HELPER)
  ok(st.isFile() && st.nlink === 1 && st.uid === 0 && st.gid === 0
    && (st.mode & 0o7777) === 0o555 && sha(bytes) === digest)
  ok(bytes.length >= 64 && bytes.subarray(0, 6).equals(Buffer.from([127, 69, 76, 70, 2, 1]))
    && bytes.readUInt16LE(18) === 62 && bytes.readUInt16LE(54) === 56)
  const n = bytes.readUInt16LE(56), pos = Number(bytes.readBigUInt64LE(32))
  ok(pos >= 64 && n > 0 && n <= 64 && pos + n * 56 <= bytes.length)
  const interps = []
  for (let i = 0; i < n; i++) {
    const j = pos + i * 56
    if (bytes.readUInt32LE(j) !== 3) continue
    const offset = Number(bytes.readBigUInt64LE(j + 8)), length = Number(bytes.readBigUInt64LE(j + 32))
    ok(offset >= 64 && length > 1 && length <= 128 && offset + length <= bytes.length && bytes[offset + length - 1] === 0)
    interps.push(bytes.subarray(offset, offset + length - 1).toString('ascii'))
  }
  const loader = '/lib64/ld-linux-x86-64.so.2'
  ok(interps.length === 1 && interps[0] === loader
    && fs.lstatSync(fs.realpathSync(loader)).uid === 0 && fs.realpathSync(loader).startsWith('/usr/lib/'))
  privateRun(loader, ['--verify', HELPER], { scope: 'owned', strictStderr: true })
  const linkage = privateRun(loader, ['--list', HELPER], { scope: 'owned', strictStderr: true })
  ok(linkage.trim().length > 0 && !linkage.includes('not found') && !linkage.includes('/fixture')
    && !linkage.includes('/opt/t004'))
  const p = privateRun(HELPER, ['--version'], { scope: 'owned', strictStderr: true }).trim()
  ok(/^pg_controldata \(PostgreSQL\) 17\.12(?: \([^()\r\n]+\))?$/.test(p))
}
function controlID() {
  const r = privateRun(HELPER, ['-D', DATA], { scope: 'owned', strictStderr: true })
  const one = (p) => {
    const a = [...r.matchAll(p)]; ok(a.length === 1); return a[0][1]
  }
  ok(one(/^pg_control version number:\s+([0-9]+)$/gm) === '1700'
    && one(/^Catalog version number:\s+([0-9]+)$/gm) === '202406281'
    && one(/^Database cluster state:\s+([a-z ]+)$/gm) === 'shut down')
  const id = one(/^Database system identifier:\s+([0-9]+)$/gm)
  ok(CONTROL.test(id)); return id
}
function child(exe, args, env) {
  const proc = spawn(exe, args, { env, cwd: TMP, stdio: 'ignore' })
  ok(proc.pid > 1)
  const entry = { proc, status: null, error: false }
  entry.exit = new Promise((resolve) => {
    proc.once('error', () => { entry.error = true; resolve() })
    proc.once('exit', (code, signal) => { entry.status = { code, signal }; resolve() })
  })
  remaining.push(entry)
  return entry
}
function ensureAlive() {
  ok(!terminating && remaining.every((e) => !e.error && e.status === null))
}
function netListeners() {
  const result = new Map()
  for (const proto of ['tcp','tcp6','udp','udp6','raw','raw6']) {
    const p = '/proc/net/' + proto
    if (proto.endsWith('6') && !fs.existsSync(p)) continue
    for (const line of fs.readFileSync(p, 'ascii').trim().split('\n').slice(1)) {
      const a = line.trim().split(/\s+/)
      if (proto.startsWith('tcp') && a[3] !== '0A') continue
      ok(proto === 'tcp' && a[1].startsWith('0100007F:'))
      const port = Number.parseInt(a[1].split(':')[1], 16)
      ok(!result.has(port) && /^[0-9]+$/.test(a[9]))
      result.set(port, a[9])
    }
  }
  return result
}
function fdOwner(inode, pid) {
  const dir = '/proc/' + pid + '/fd'
  return fs.readdirSync(dir).some((f) => {
    try { return fs.readlinkSync(path.join(dir, f)) === 'socket:[' + inode + ']' }
    catch (err) { if (err.code === 'ENOENT') return false; throw err }
  })
}
function unixListeners() {
  return fs.readFileSync('/proc/net/unix', 'ascii').trim().split('\n').slice(1)
    .map((s) => s.trim().split(/\s+/))
    .filter((a) => a[3] === '00010000' && a[5] === '01')
}
function ownedPostgresEndpoint(pg) {
  const filename = SOCKET + '/.s.PGSQL.' + PORT.pg
  const lines = unixListeners()
  if (lines.length === 0) return undefined
  ok(lines.length === 1 && lines[0][7] === filename && lines[0][4] === '0001'
    && fdOwner(lines[0][6], pg.proc.pid))
  const st = fs.lstatSync(filename)
  ok(st.isSocket() && st.uid === 1000 && st.gid === 1000 && (st.mode & 0o7777) === 0o700)
  return [pg.proc.pid, lines[0][6], st.dev, st.ino].join(':')
}
async function waitForOwnedPostgres(pg, password) {
  const deadline = process.hrtime.bigint() + 15000000000n
  for (;;) {
    ok(process.hrtime.bigint() < deadline)
    ensureAlive()
    const before = ownedPostgresEndpoint(pg)
    if (before !== undefined) {
      let ready = false
      // A Unix listener can exist before PostgreSQL accepts SQL; retry only this exact read.
      // Ownership, liveness and timeout checks are outside the retryable psql errors.
      const probeMs = Math.min(1000, Number((deadline - process.hrtime.bigint()) / 1000000n))
      ok(probeMs >= 1)
      try { ready = psql(password, 'SELECT 1;\n', probeMs) === '1' } catch { /* still starting */ }
      ensureAlive()
      ok(before === ownedPostgresEndpoint(pg))
      if (ready && process.hrtime.bigint() < deadline) return before
    }
    const remainingMs = Number((deadline - process.hrtime.bigint()) / 1000000n)
    ok(remainingMs > 0)
    await wait(Math.min(150, remainingMs))
  }
}
function socketOwners(pg, auth, rest, mail) {
  const listenerMap = netListeners()
  const targets = [[PORT.relay,1], [PORT.auth,auth.proc.pid], [PORT.rest,rest.proc.pid],
    [PORT.mail,mail.proc.pid], [PORT.smtp,mail.proc.pid]]
  ok(listenerMap.size === targets.length)
  for (const [port, pid] of targets) ok(listenerMap.has(port) && fdOwner(listenerMap.get(port), pid))
  ok(ownedPostgresEndpoint(pg) !== undefined)
  const ownerPids = new Set([1, pg.proc.pid, auth.proc.pid, rest.proc.pid, mail.proc.pid])
  for (const pid of pids()) {
    if (ownerPids.has(pid)) continue
    // PostgreSQL is the only expected service to fork database workers.
    let fields
    try { fields = procStatus(pid) } catch (err) { if (err.code === 'ENOENT') continue; throw err }
    ok(Number(fields.PPid) === pg.proc.pid && fields.Uid.split(/\s+/).every((n) => n === '1000'))
  }
}
function httpLocal(port, verb, target, settings = {}) {
  ok(Object.values(PORT).includes(port) && port !== PORT.pg && port !== PORT.smtp
    && ['GET','POST'].includes(verb) && typeof target === 'string' && target.startsWith('/')
    && !target.startsWith('//') && !/[\r\n ]/.test(target) && target.length < 4096)
  const raw = settings.body === undefined ? null : Buffer.from(JSON.stringify(settings.body))
  const headers = { accept: 'application/json', ...(settings.headers ?? {}) }
  if (raw !== null) Object.assign(headers, { 'content-type': 'application/json', 'content-length': raw.length })
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method: verb, path: target, agent: false, headers }, (res) => {
      const pieces = []
      let size = 0
      res.on('data', (b) => {
        size += b.length
        if (size > 1024 * 1024) { req.destroy(new Error('response exceeds limit')); return }
        pieces.push(b)
      })
      res.on('end', () => resolve(wrap(res.statusCode, res.headers, Buffer.concat(pieces))))
      res.on('error', reject)
    })
    req.setTimeout(4000, () => req.destroy(new Error('loopback timeout')))
    req.on('error', reject)
    req.end(raw ?? undefined)
  })
}
function queryURI(role, secret) {
  ok([AUTH,REST].includes(role) && HEX.test(secret))
  return 'postgresql://' + role + ':' + secret + '@/postgres?host=' + encodeURIComponent(SOCKET) + '&port=5432&sslmode=disable&connect_timeout=4'
}
function psql(password, input, probeMs = 0) {
  ok(HEX.test(password) && typeof input === 'string' && input.length < 65536
    && Number.isInteger(probeMs) && 0 <= probeMs && probeMs <= 1000
    && (probeMs === 0 || input === 'SELECT 1;\n'))
  const readiness = probeMs > 0
  return privateRun(envFile('native/database/bin/psql'),
    ['-X','--no-password','--quiet','--tuples-only','--no-align','--set','ON_ERROR_STOP=on','-d','postgres','-U',BOOT],
    { env: { ...ENV, PGHOST: SOCKET, PGPORT: String(PORT.pg), PGPASSWORD: password,
        PGCONNECT_TIMEOUT: readiness ? '1' : '3',
        ...(readiness ? { PGOPTIONS: '-c default_transaction_read_only=on' } : {}) },
      input, timeout: readiness ? probeMs : 30000, scope: 'owned', strictStderr: true }).trim()
}
function smallJSON(r, status) { ok(r.status === status); return bodyJSON(r) }
function restDenied(r, status) {
  const body = smallJSON(r, status)
  ok(Object.keys(body).sort().join(',') === 'code,message' && body.code === '42501'
    && typeof body.message === 'string'
    && /^(permission denied for schema fatimania_qa_data|permission denied for table owned_marker|permission denied for column owner_id of relation owned_marker)$/.test(body.message))
}
function bearer(token) { ok(typeof token === 'string' && token.length < 8192 && JWT.test(token)); return { authorization: 'Bearer ' + token } }
function claimInfo(token) {
  bearer(token)
  const c = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'))
  ok(c.iss === ISSUER && (c.aud === 'authenticated' || JSON.stringify(c.aud) === '["authenticated"]')
    && c.role === 'authenticated' && c.is_anonymous === false
    && safeSubject(c.sub) && safeSubject(c.session_id) && Number.isSafeInteger(c.exp))
  const ttl = c.exp - Math.floor(Date.now() / 1000)
  ok(ttl > 120 && ttl <= 3615)
  return c
}
function acceptedLink(full) {
  const u = new URL(full)
  ok(u.origin === ORIGIN && !u.username && !u.password && !u.hash
    && u.pathname === '/auth/v1/verify' && [...u.searchParams.keys()].sort().join(',') === 'redirect_to,token,type'
    && u.searchParams.get('redirect_to') === REDIRECT && u.searchParams.get('type') === 'signup'
    && /^pkce_[a-f0-9]{56}$/.test(u.searchParams.get('token') ?? ''))
  return u
}
function startRelay(publishable) {
  const s = http.createServer({ requestTimeout: 5000, headersTimeout: 3000 }, async (req, res) => {
    try {
      ok(req.method === 'GET')
      let upstream
      if (req.url === '/auth/v1/user') {
        ok(req.headers.apikey === publishable)
        const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
        upstream = await httpLocal(PORT.auth, 'GET', '/user', { headers: bearer(token) })
      } else {
        ok(req.url.startsWith('/auth/v1/verify?'))
        const u = acceptedLink(ORIGIN + req.url)
        upstream = await httpLocal(PORT.auth, 'GET', '/verify' + u.search)
      }
      if (upstream.headers.location !== undefined) {
        const redirect = new URL(upstream.headers.location)
        ok(redirect.origin === ORIGIN && redirect.pathname === '/fixture-confirmed'
          && !redirect.username && !redirect.password && !redirect.hash
          && [...redirect.searchParams.keys()].join(',') === 'code'
          && safeSubject(redirect.searchParams.get('code')))
        res.setHeader('Location', redirect.href)
      }
      res.writeHead(upstream.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(req.url === '/auth/v1/user' ? upstream.bytes : '')
    } catch { res.writeHead(503, { 'Cache-Control': 'no-store' }); res.end() }
  })
  return new Promise((resolve, reject) => {
    s.once('error', reject)
    s.listen(PORT.relay, '127.0.0.1', () => resolve(s))
  })
}
async function waitForReady(fn) {
  for (let i = 0; i < 90; i++) {
    ensureAlive()
    try { if (await fn()) return }
    catch { /* pre-mutation readiness only; body is never logged */ }
    await wait(220)
  }
  ok(false)
}
async function confirmViaMail(email) {
  let messageId
  for (let i = 0; i < 30; i++) {
    ensureAlive()
    const list = smallJSON(await httpLocal(PORT.mail, 'GET', '/api/v1/messages?limit=10'), 200)
    ok(Array.isArray(list.messages) && list.total <= 2)
    const filter = list.messages.filter((m) => m.To?.length === 1 && m.To[0]?.Address === email)
    ok(filter.length <= 1)
    if (filter.length === 1) { messageId = filter[0].ID; break }
    await wait(200)
  }
  ok(typeof messageId === 'string' && /^[0-9A-Za-z_-]{8,96}$/.test(messageId))
  const msg = smallJSON(await httpLocal(PORT.mail, 'GET', '/api/v1/message/' + messageId), 200)
  ok(msg.To?.length === 1 && msg.To[0]?.Address === email && typeof msg.HTML === 'string'
    && !msg.Cc?.length && !msg.Bcc?.length && msg.HTML.length < 128000)
  const links = [...msg.HTML.matchAll(/\bhref=["']([^"'<>]+)["']/gi)].map((m) => m[1].replaceAll('&amp;', '&'))
    .filter((v) => v.startsWith(ISSUER + '/verify?'))
  ok(new Set(links).size === 1)
  const u = acceptedLink(links[0])
  const result = await httpLocal(PORT.relay, 'GET', u.pathname + u.search)
  ok(result.status === 303)
  const next = new URL(result.headers.location)
  ok(next.origin === ORIGIN && next.pathname === '/fixture-confirmed' && !next.hash
    && [...next.searchParams.keys()].join(',') === 'code' && safeSubject(next.searchParams.get('code')))
  // Do not exchange or follow the unused PKCE code, and do not persist it.
}
async function signup(address, password) {
  const challenge = createHash('sha256').update(randomBytes(32).toString('base64url')).digest('base64url')
  const res = await httpLocal(PORT.auth, 'POST', '/signup?redirect_to=' + encodeURIComponent(REDIRECT),
    { body: { email: address, password, code_challenge: challenge, code_challenge_method: 's256' } })
  const data = smallJSON(res, 200)
  ok(safeSubject(data.id) && data.email === address && data.access_token === undefined
     && data.refresh_token === undefined && !data.email_confirmed_at)
  return data.id
}
async function signIn(email, password, expected) {
  const result = smallJSON(await httpLocal(PORT.auth, 'POST', '/token?grant_type=password',
    { body: { email, password } }), 200)
  // Do not retain refresh material. Caller access is the fixture's normal provider-issued token.
  ok(result.user?.id === expected && result.user?.email === email && Boolean(result.user?.email_confirmed_at))
  const c = claimInfo(result.access_token)
  ok(c.sub === expected)
  return { token: result.access_token, sid: c.session_id }
}
function witnessPair(secret, idsForWitness) {
  ok(idsForWitness.every(safeSubject) && idsForWitness.length === 6)
  const [a,s,b,t,c,u] = idsForWitness
  // IDs come from genuine owned, ordinary sessions and are strict UUIDs. Query returns bools only.
  const out = psql(secret, 'SELECT ' + [[a,s],[b,t],[c,u]].map(([id,sid]) =>
    "EXISTS(SELECT FROM auth.sessions WHERE user_id='" + id + "'::uuid AND id='" + sid + "'::uuid)").join(',')
    + ';\n')
  ok(out === 'f|t|t')
}

async function run() {
  process.umask(0o077)
  assertInside(true)
  phase = 'immutable-inputs'
  const sealed = evalSourceTree()
  for (const name of [TMP + '/home', TMP + '/work', SOCKET]) fs.mkdirSync(name, { mode: 0o700 })
  helperABI(sealed.helperSHA256)
  for (const bin of ['postgres','psql']) {
    const v = privateRun(envFile('native/database/bin/' + bin), ['--version'],
      { scope:'owned', strictStderr:true }).trim()
    ok(v.startsWith(bin + ' (PostgreSQL) 17.12')
      && /^\s*(?:\([A-Za-z0-9 .+_~:-]+\))?$/.test(v.slice((bin + ' (PostgreSQL) 17.12').length)))
  }
  const fresh = () => randomBytes(32).toString('hex')
  const boot = fresh(), authDB = fresh(), restDB = fresh(), providerJWT = fresh(), publishable = 'fixture-publishable-' + fresh()
  const nonce = fresh().slice(0, 12)
  const owner = ['fatimania-qa-owner-' + nonce + '@example.test', fresh()]
  const control = ['fatimania-qa-control-' + nonce + '@example.test', fresh()]
  const pid1Only = fs.existsSync(DATA) === false && new Set([boot,authDB,restDB,providerJWT,owner[1],control[1]]).size === 6
  ok(pid1Only)
  phase = 'owned-native-database'
  const pwfile = TMP + '/bootstrap-password'
  fs.writeFileSync(pwfile, boot + '\n', { flag: 'wx', mode: 0o600 })
  try {
    privateRun(envFile('native/database/bin/initdb'), ['-D',DATA,'--username=postgres','--encoding=UTF8',
      '--locale=C','--auth-local=scram-sha-256','--auth-host=reject','--pwfile=' + pwfile,'--no-instructions'],
      { scope: 'owned', timeout: 60000, strictStderr: true })
  } finally { fs.unlinkSync(pwfile) }
  const dbID = controlID()
  const pg = child(envFile('native/database/bin/postgres'), ['-D', DATA,'-c','listen_addresses=','-c','port=5432',
    '-c','unix_socket_directories=' + SOCKET,'-c','unix_socket_permissions=0700','-c','ssl=off',
    '-c','log_statement=none','-c','log_min_error_statement=panic','-c','logging_collector=off',
    '-c','dynamic_shared_memory_type=mmap','-c','jit=off','-c','shared_buffers=32MB'], ENV)
  const readyProof = await waitForOwnedPostgres(pg, boot)
  const bootstrap = fs.readFileSync(envFile('container-bootstrap.sql'), 'utf8')
  ensureAlive()
  ok(readyProof === ownedPostgresEndpoint(pg))
  psql(boot, '\\set qa_cluster_system_id ' + dbID + '\n\\set qa_auth_db_password ' + authDB +
    '\n\\set qa_rest_db_password ' + restDB + '\n' + bootstrap)
  phase = 'actual-provider-migrations'
  const { privateKey,publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const kid = randomUUID()
  const pub = { ...publicKey.export({ format: 'jwk' }), alg: 'ES256', use: 'sig', key_ops: ['verify'], kid }
  const prv = { ...privateKey.export({ format: 'jwk' }), alg: 'ES256', use: 'sig', key_ops: ['sign'], kid }
  ok(prv.kty === 'EC' && prv.crv === 'P-256' && typeof prv.d === 'string' && !('d' in pub)
    && pub.x === prv.x && pub.y === prv.y)
  const authEnv = { ...ENV, GOTRUE_API_HOST:'127.0.0.1', GOTRUE_API_PORT:String(PORT.auth), PORT:String(PORT.auth),
    GOTRUE_DB_DRIVER:'postgres', GOTRUE_DB_DATABASE_URL:queryURI(AUTH,authDB), DB_NAMESPACE:'auth',
    GOTRUE_DB_MAX_POOL_SIZE:'2', GOTRUE_SITE_URL:REDIRECT, API_EXTERNAL_URL:ISSUER,
    GOTRUE_JWT_SECRET:providerJWT, GOTRUE_JWT_KEYS:JSON.stringify([prv]),
    GOTRUE_JWT_VALID_METHODS:'ES256', GOTRUE_JWT_ISSUER:ISSUER,
    GOTRUE_JWT_AUD:'authenticated', GOTRUE_JWT_DEFAULT_GROUP_NAME:'authenticated', GOTRUE_JWT_EXP:'3600',
    GOTRUE_JWT_ADMIN_ROLES:'reserved_disabled_qa_role',
    GOTRUE_EXTERNAL_EMAIL_ENABLED:'true', GOTRUE_EXTERNAL_PHONE_ENABLED:'false',
    GOTRUE_EXTERNAL_ANONYMOUS_USERS_ENABLED:'false', GOTRUE_DISABLE_SIGNUP:'false',
    GOTRUE_MAILER_AUTOCONFIRM:'false', GOTRUE_MAILER_ALLOW_UNVERIFIED_EMAIL_SIGN_INS:'false',
    GOTRUE_MAILER_URLPATHS_CONFIRMATION:ISSUER + '/verify', GOTRUE_RATE_LIMIT_EMAIL_SENT:'2',
    GOTRUE_SMTP_HOST:'127.0.0.1', GOTRUE_SMTP_PORT:String(PORT.smtp),
    GOTRUE_SMTP_ADMIN_EMAIL:'qa-sender@example.test', GOTRUE_SMTP_LOGGING_ENABLED:'false',
    GOTRUE_LOG_LEVEL:'error' }
  privateRun(envFile('native/auth/bin/auth'), ['migrate'], { env:authEnv, timeout:60000, scope:'owned' })
  const companion = fs.readFileSync(envFile('postgrest-own-row-fixture.sql'), 'utf8')
  psql(boot, '\\set qa_cluster_system_id ' + dbID + '\n\\set qa_rest_login ' + REST + '\n' + companion)
  phase = 'owned-service-boundary'
  const escaped = (s) => s.replace(/[.*+?^'$\x7b\x7d()|[\]\\]/g, '\\$&')
  const mailEnv = { ...ENV, MP_UI_BIND_ADDR:'127.0.0.1:' + PORT.mail, MP_SMTP_BIND_ADDR:'127.0.0.1:' + PORT.smtp,
    MP_SMTP_DISABLE_RDNS:'true', MP_DISABLE_VERSION_CHECK:'true', MP_DATABASE:TMP + '/mail.sqlite3',
    MP_SMTP_ALLOWED_RECIPIENTS:'^(' + escaped(owner[0]) + '|' + escaped(control[0]) + ')$' }
  const mail = child(envFile('native/mail/bin/mailpit'), [], mailEnv)
  const auth = child(envFile('native/auth/bin/auth'), ['serve'], authEnv)
  const rest = child(envFile('native/rest/bin/postgrest'), [], { ...ENV,
    PGRST_DB_URI:queryURI(REST,restDB), PGRST_DB_CONFIG:'false', PGRST_DB_POOL:'2', PGRST_DB_MAX_ROWS:'10',
    PGRST_DB_ANON_ROLE:'anon', PGRST_DB_SCHEMAS:'fatimania_qa_data', PGRST_DB_EXTRA_SEARCH_PATH:'pg_catalog',
    PGRST_CLIENT_ERROR_VERBOSITY:'minimal',
    PGRST_SERVER_HOST:'127.0.0.1', PGRST_SERVER_PORT:String(PORT.rest),
    PGRST_JWT_AUD:'authenticated', PGRST_JWT_SECRET:JSON.stringify({ keys:[pub] }) })
  listener = await startRelay(publishable)
  await waitForReady(async () => {
    const health = smallJSON(await httpLocal(PORT.auth,'GET','/health'), 200)
    ok(health.version === 'v2.199.0' || health.version === '2.199.0')
    const inbox = smallJSON(await httpLocal(PORT.mail,'GET','/api/v1/messages?limit=10'), 200)
    ok(inbox.total === 0 && netListeners().has(PORT.rest))
    restDenied(await httpLocal(PORT.rest,'GET','/owned_marker?select=marker'),401)
    return true
  })
  ensureAlive(); assertInside(false); socketOwners(pg,auth,rest,mail)
  // Issue no credentials until all exact listeners, dependencies and provider setup are verified.
  phase = 'owned-mailpit-confirmation'
  const a = await signup(...owner)
  await confirmViaMail(owner[0])
  const b = await signup(...control)
  ok(a !== b)
  await confirmViaMail(control[0])
  ok(psql(boot,'SELECT count(*) FROM auth.sessions;\n') === '0')
  const seed = fs.readFileSync(envFile('seed-owned-markers.sql'),'utf8').trimEnd()
  ok(seed.endsWith(';') && safeSubject(a) && safeSubject(b)
    && owner[0] === 'fatimania-qa-owner-' + nonce + '@example.test'
    && control[0] === 'fatimania-qa-control-' + nonce + '@example.test')
  const bound = '\\bind ' + [a,owner[0],b,control[0]].map((s) => "'" + s + "'").join(' ')
  const reply = psql(boot,'BEGIN;\n' + seed.slice(0,-1) + '\n' + bound + '\n\\g\nCOMMIT;\n')
  ok(reply.split('\n').sort().join('|') === 'fixture-control|fixture-owner')
  const target = await signIn(...owner,a), keep = await signIn(...owner,a), other = await signIn(...control,b)
  ok(new Set([target.sid,keep.sid,other.sid]).size === 3 && psql(boot,'SELECT count(*) FROM auth.sessions;\n') === '3')
  const { createApp } = await import(pathToFileURL(envFile('fatimania/apps/api/dist/app.js')).href)
  ok(typeof createApp === 'function')
  const app = createApp({ url:ORIGIN, publishableKey:publishable })
  phase = 'ordinary-native-evidence'
  const passed = {}
  const mark = (restUri, user) => httpLocal(PORT.rest,'GET',restUri,user ? { headers:bearer(user.token) } : {})
  const dataURI = '/owned_marker?select=marker'
  const appRead = (session) => app.request('/api/v1/account', { headers:bearer(session.token) })
  const providerRead = (session) => httpLocal(PORT.auth,'GET','/user',{headers:bearer(session.token)})
  const exactOwn = async (session, current, id, value) => {
    const raw = smallJSON(await providerRead(session), 200)
    ok(raw.id === id && raw.email === current[0] && Boolean(raw.email_confirmed_at))
    const ownApp = await appRead(session); const ownRecord = await ownApp.json()
    ok(ownApp.status === 200 && ownApp.headers.get('cache-control') === 'no-store'
      && Object.keys(ownRecord).sort().join(',') === 'email,emailConfirmed'
      && ownRecord.email === current[0] && ownRecord.emailConfirmed === true)
    const rows = smallJSON(await mark(dataURI,session),200)
    ok(JSON.stringify(rows) === JSON.stringify([{ marker:value }]))
  }
  restDenied(await mark(dataURI),401)
  passed[Q.anon] = true
  await exactOwn(target,owner,a,'fixture-owner'); await exactOwn(keep,owner,a,'fixture-owner')
  await exactOwn(other,control,b,'fixture-control')
  passed[Q.before] = true
  ok(JSON.stringify(smallJSON(await mark(dataURI + '&marker=eq.fixture-control',target),200)) === '[]')
  restDenied(await mark('/owned_marker?select=owner_id',target),403)
  await exactOwn(target,owner,a,'fixture-owner')
  passed[Q.narrow] = true
  claimInfo(target.token)
  const logout = await httpLocal(PORT.auth,'POST','/logout?scope=local',{headers:bearer(target.token)})
  ok(logout.status === 204 && logout.bytes.length === 0)
  witnessPair(boot,[a,target.sid,a,keep.sid,b,other.sid])
  passed[Q.logout] = true
  claimInfo(target.token)
  const old = smallJSON(await providerRead(target),403)
  ok(old.error_code === 'session_not_found')
  const denied = await appRead(target)
  ok(denied.status === 401 && denied.headers.get('cache-control') === 'no-store'
    && JSON.stringify(await denied.json()) === JSON.stringify({ error:'Unauthorized' }))
  ok(JSON.stringify(smallJSON(await mark(dataURI,target),200)) === '[]')
  passed[Q.after] = true
  await exactOwn(keep,owner,a,'fixture-owner'); await exactOwn(other,control,b,'fixture-control')
  passed[Q.controls] = true
  ensureAlive(); socketOwners(pg,auth,rest,mail)
  return passed
}
async function closeOwned() {
  terminating = true
  if (listener) await new Promise((resolve) => { listener.close(resolve); listener.closeAllConnections() })
  let forced = false
  for (const entry of remaining.reverse()) {
    if (entry.status || entry.error) continue
    entry.proc.kill(entry === remaining.at(-1) ? 'SIGINT' : 'SIGTERM')
    await Promise.race([entry.exit, wait(4500)])
    if (entry.status === null && !entry.error) {
      forced = true; entry.proc.kill('SIGKILL'); await Promise.race([entry.exit, wait(2500)])
    }
    ok(entry.status !== null || entry.error)
  }
  ok(!forced && netListeners().size === 0 && unixListeners().length === 0 && pids().length === 1 && pids()[0] === 1)
  const socketFile = SOCKET + '/.s.PGSQL.' + PORT.pg
  ok(!fs.existsSync(socketFile))
  for (const name of fs.readdirSync(TMP)) fs.rmSync(path.join(TMP, name), { recursive:true, force:false })
  ok(fs.readdirSync(TMP).length === 0)
}
const phases = new Set(['boundary','immutable-inputs','owned-native-database','actual-provider-migrations',
  'owned-service-boundary','owned-mailpit-confirmation','ordinary-native-evidence','cleanup'])
let evidence
try {
  evidence = await run()
  approved = true
} catch {
  process.stderr.write('BLOCKED: ' + (phases.has(phase) ? phase : 'internal') + '\n')
}
if (phase !== 'boundary') {
  try { await closeOwned() }
  catch { approved = false; process.stderr.write('BLOCKED: cleanup\n') }
}
if (approved) {
  process.stdout.write(JSON.stringify({ scope:'native-local-fixture-only', evidence, cleanup:true,
    hostedAuth:false, t001:false, t003:false, fullT004:false }) + '\n')
} else process.exitCode = 2
