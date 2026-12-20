import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const createClient = vi.hoisted(() => vi.fn())

vi.mock('@supabase/supabase-js', () => ({ createClient }))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetModules()
  window.history.replaceState(null, '', '/')
})

it.each([
  ['an invalid URL', 'not-a-url', 'sb_publishable_12345678901234567890'],
  ['a missing publishable key', 'https://config-guard.invalid', ''],
])('keeps browser auth inactive with %s', async (_case, url, key) => {
  vi.stubEnv('VITE_SUPABASE_URL', url)
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', key)
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'public-test-key')
  const request = vi.fn()
  vi.stubGlobal('fetch', request)
  const callback =
    '/auth/email-change?code=configuration-fixture#hint=configuration-fixture-fragment'
  window.history.replaceState(null, '', callback)

  const { default: App } = await import('./App')
  render(<App />)

  expect(screen.getByRole('alert').textContent).toContain(
    'Authentication is not configured',
  )
  expect(createClient).not.toHaveBeenCalled()
  expect(request).not.toHaveBeenCalled()
  expect(
    window.location.pathname + window.location.search + window.location.hash,
  ).toBe(callback)
  expect(document.body.textContent).not.toContain('configuration-fixture')
})
