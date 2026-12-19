import { expect, it } from 'vitest'
import { createApp } from './app.js'

it('never caches an account read, including early authentication failures', async () => {
  const configured = createApp({
    url: 'https://auth.invalid',
    publishableKey: 'public-test',
    fetch: async () => new Response(null, { status: 503 }),
  })
  const path = '/api/v1/account'
  const unavailable = await configured.request(path, {
    headers: { Authorization: 'Bearer synthetic' },
  })
  const anonymous = await configured.request(path)
  const unconfigured = await createApp().request(path)
  expect([anonymous.status, unavailable.status, unconfigured.status]).toEqual([
    401, 503, 503,
  ])
  for (const response of [anonymous, unavailable, unconfigured]) {
    expect(response.headers.get('Cache-Control')).toBe('no-store')
  }
})
