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
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-public-key')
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
    expect(url.searchParams.get('redirect_to')).toBe(
      window.location.origin + callback,
    )
    expect(JSON.parse(String(init.body))).toMatchObject({
      code_challenge: expect.any(String),
      code_challenge_method: expect.any(String),
    })
  },
)

it('does not consume unsolicited email-change fragment credentials', async () => {
  const request = vi.fn(async () => Response.json({}))
  vi.stubGlobal('fetch', request)
  window.history.replaceState(
    null,
    '',
    '/auth/email-change?code=ignored#access_token=ignored',
  )
  render(<App />)
  expect(
    await screen.findByRole('heading', { name: 'Sign in to Fatimania' }),
  ).toBeTruthy()
  expect(window.location.pathname).toBe('/sign-in')
  expect(window.location.search + window.location.hash).toBe('')
  expect(request).not.toHaveBeenCalled()
})
