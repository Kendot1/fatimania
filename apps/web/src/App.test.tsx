import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'

let App: typeof import('./App').default

beforeAll(async () => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://auth-routing.invalid')
  vi.stubEnv(
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    'sb_publishable_12345678901234567890',
  )
  App = (await import('./App')).default
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it.each([
  ['/register', 'Create account', '/auth/v1/signup', '/auth/confirm'],
  [
    '/forgot-password',
    'Request recovery',
    '/auth/v1/recover',
    '/reset-password',
  ],
])(
  'issues a PKCE request from %s to its matching callback',
  async (route, button, endpoint, callback) => {
    const request = vi.fn(async () => Response.json({}))
    vi.stubGlobal('fetch', request)
    window.history.replaceState(null, '', route)
    render(<App />)
    await screen.findByLabelText('Email')
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'person@example.test' },
    })
    if (route === '/register')
      fireEvent.change(screen.getByLabelText('Password'), {
        target: { value: 'long-test-password' },
      })
    fireEvent.click(screen.getByRole('button', { name: button }))
    await waitFor(() => expect(request).toHaveBeenCalledOnce())
    const [input, init] = request.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    const url = new URL(input)
    expect(url.pathname).toBe(endpoint)
    const redirect = new URL(url.searchParams.get('redirect_to')!)
    expect(redirect.origin + redirect.pathname).toBe(
      window.location.origin + callback,
    )
    expect(redirect.searchParams.get('sb_flow_id')).toMatch(
      /^[A-Za-z0-9_-]{8,64}$/,
    )
    expect(JSON.parse(String(init.body))).toMatchObject({
      code_challenge: expect.any(String),
      code_challenge_method: expect.any(String),
    })
  },
)

it('rejects unsolicited email-change fragment credentials without contacting Auth', async () => {
  const request = vi.fn(async () => Response.json({}))
  vi.stubGlobal('fetch', request)
  window.history.replaceState(
    null,
    '',
    '/auth/email-change?code=ignored#access_token=ignored',
  )
  render(<App />)
  expect(
    await screen.findByRole('heading', { name: 'Confirm email change' }),
  ).toBeTruthy()
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(window.location.pathname).toBe('/auth/email-change')
  expect(window.location.search + window.location.hash).toBe('')
  expect(request).not.toHaveBeenCalled()
})
