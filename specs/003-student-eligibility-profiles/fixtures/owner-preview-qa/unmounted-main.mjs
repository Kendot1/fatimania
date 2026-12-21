// Pin and compare the main sources before reporting this historical negative control.
import assert from 'node:assert/strict'
import { createApp } from '../../../../apps/api/src/app.ts'
import { checkOwnerPreview, CheckFailure } from './contract.mjs'

let transportCalls = 0
const blocked = async () => {
  transportCalls++
  throw new Error('No network in this control')
}
globalThis.fetch = blocked
const app = createApp({
  url: 'https://fixture.invalid',
  publishableKey: 'fixture-only',
  fetch: blocked,
})
assert.equal((await app.request('/api/v1/health')).status, 200)
assert.equal((await app.request('/api/v1/account')).status, 401)
for (const [caseName, headers] of [
  ['invalid-caller', {}],
  ['saved-a', { authorization: 'Bearer synthetic-marker' }],
]) {
  const response = await app.request('/api/v1/profile/me', { headers })
  assert.equal(response.status, 404)
  await assert.rejects(
    checkOwnerPreview(caseName, response),
    (e) => e instanceof CheckFailure && e.code === 'unexpected-404',
  )
}
assert.equal(transportCalls, 0)
console.log(
  'Main controls: health 200, unsigned account 401, owner preview 404 with/without fixture header; no transport. Product checks: NOT RUN.',
)
