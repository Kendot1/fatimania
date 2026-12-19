import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.resetModules()
})

it('shows a safe configuration error rather than a blank page for an invalid URL', async () => {
  vi.stubEnv('VITE_SUPABASE_URL', 'not-a-url')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'public-test-key')
  const { default: App } = await import('./App')
  render(<App />)
  expect(screen.getByRole('alert').textContent).toContain(
    'Authentication is not configured',
  )
})
