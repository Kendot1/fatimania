import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import type { Session } from '@supabase/supabase-js'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'

const sdk = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signOut: vi.fn(),
}))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: sdk }),
}))

const first = {
  access_token: 'fixture-session-first',
  user: { id: 'fixture-first', email: 'first@example.test' },
} as Session
const second = {
  access_token: 'fixture-session-second',
  user: { id: 'fixture-second', email: 'second@example.test' },
} as Session

let App: typeof import('./App').default
let receiveSession: (
  event: 'SIGNED_IN' | 'SIGNED_OUT',
  session: Session | null,
) => void

beforeAll(async () => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://account-switch.invalid')
  vi.stubEnv(
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    'sb_publishable_12345678901234567890',
  )
  App = (await import('./App')).default
})

beforeEach(() => {
  sdk.signOut.mockReset().mockResolvedValue({ error: null })
  sdk.getSession
    .mockReset()
    .mockResolvedValue({ data: { session: first }, error: null })
  sdk.onAuthStateChange.mockReset().mockImplementation((callback) => {
    receiveSession = callback
    return { data: { subscription: { unsubscribe: vi.fn() } } }
  })
  window.history.replaceState(null, '', '/account')
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function fixtureFetch(deletion?: Promise<Response>) {
  const requests = vi.fn(async (resource: string, options?: RequestInit) => {
    if (resource !== '/api/v1/account') throw new Error('Unexpected endpoint')
    const bearer = new Headers(options?.headers).get('Authorization')
    const session = [first, second].find(
      (candidate) => bearer === `Bearer ${candidate.access_token}`,
    )
    if (!session) return new Response(null, { status: 401 })
    if (options?.method === 'DELETE') {
      if (!deletion) throw new Error('Unexpected mutation')
      return deletion
    }
    if (options?.method !== 'GET') throw new Error('Unexpected method')
    return Response.json({ email: session.user.email, emailConfirmed: true })
  })
  vi.stubGlobal('fetch', requests)
  return requests
}

function fillDeletionForm() {
  fireEvent.change(screen.getByLabelText('Current password'), {
    target: { value: 'fixture-input' },
  })
  fireEvent.click(
    screen.getByRole('checkbox', { name: /permanently deletes/i }),
  )
}

async function switchToSecond() {
  sdk.getSession.mockResolvedValue({ data: { session: second }, error: null })
  act(() => receiveSession('SIGNED_IN', second))
  await screen.findByText('Email: second@example.test')
}

it('clears deletion input and consent when the signed-in account changes', async () => {
  const requests = fixtureFetch()
  render(<App />)
  await screen.findByText('Email: first@example.test')
  fillDeletionForm()
  expect(screen.getByRole<HTMLInputElement>('checkbox').checked).toBe(true)

  await switchToSecond()

  expect(
    screen.getByLabelText<HTMLInputElement>('Current password').value,
  ).toBe('')
  expect(screen.getByRole<HTMLInputElement>('checkbox').checked).toBe(false)
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'Delete my account' })
      .disabled,
  ).toBe(true)
  expect(
    requests.mock.calls.some(([, args]) => args?.method === 'DELETE'),
  ).toBe(false)
})

it('does not sign out the current account when an earlier account deletion completes', async () => {
  let finish!: (response: Response) => void
  const calls = fixtureFetch(
    new Promise<Response>((resolve) => {
      finish = resolve
    }),
  )
  render(<App />)
  await screen.findByText('Email: first@example.test')
  fillDeletionForm()
  fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }))
  expect(
    calls.mock.calls.filter(([, args]) => args?.method === 'DELETE'),
  ).toHaveLength(1)

  await switchToSecond()
  await act(async () => finish(new Response(null, { status: 204 })))

  expect(sdk.signOut).not.toHaveBeenCalled()
  expect(window.location.pathname).toBe('/account')
  expect(screen.getByText('Email: second@example.test')).toBeTruthy()
})

async function startDeletion() {
  let finish!: (response: Response) => void
  fixtureFetch(
    new Promise<Response>((resolve) => {
      finish = resolve
    }),
  )
  render(<App />)
  await screen.findByText('Email: first@example.test')
  fillDeletionForm()
  fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }))
  return async () => {
    await act(async () => finish(new Response(null, { status: 204 })))
  }
}

it('does not act on the old deletion when the SDK switches owners before React receives the event', async () => {
  const finish = await startDeletion()
  const replace = vi.spyOn(window.history, 'replaceState')
  try {
    sdk.getSession.mockResolvedValue({ data: { session: second }, error: null })
    await finish()

    expect(sdk.signOut).not.toHaveBeenCalled()
    expect(replace.mock.calls.some(([, , url]) => url === '/sign-in')).toBe(
      false,
    )
    expect(window.location.pathname).toBe('/account')

    expect(screen.getByRole('status').textContent).toContain(
      'Account deletion confirmed.',
    )
    await switchToSecond()
    expect(screen.getByText('Email: second@example.test')).toBeTruthy()
    expect(screen.queryByText(/Account deletion confirmed/)).toBeNull()
  } finally {
    replace.mockRestore()
  }
})

it('ignores an outdated session lookup if a different account renders while it is pending', async () => {
  const finish = await startDeletion()
  let lookup!: (value: { data: { session: Session }; error: null }) => void
  sdk.getSession.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        lookup = resolve
      }),
  )
  await finish()
  expect(sdk.signOut).not.toHaveBeenCalled()

  await switchToSecond()
  await act(async () => lookup({ data: { session: first }, error: null }))

  expect(sdk.signOut).not.toHaveBeenCalled()
  expect(window.location.pathname).toBe('/account')
  expect(screen.getByText('Email: second@example.test')).toBeTruthy()
})

it.each(['null session', 'SDK error', 'lookup throws'] as const)(
  'does not change sign-in state after deletion if the fresh session is unavailable: %s',
  async (caseName) => {
    const finish = await startDeletion()
    if (caseName === 'lookup throws') {
      sdk.getSession.mockRejectedValueOnce(new Error('fixture failure'))
    } else if (caseName === 'null session') {
      sdk.getSession.mockResolvedValueOnce({
        data: { session: null },
        error: null,
      })
    } else {
      sdk.getSession.mockResolvedValueOnce({
        data: { session: first },
        error: new Error('fixture failure'),
      })
    }

    await finish()

    expect(sdk.signOut).not.toHaveBeenCalled()
    expect(window.location.pathname).toBe('/account')
    expect(screen.getByRole('status').textContent).toContain(
      'Account deletion confirmed.',
    )
    expect(
      screen.getByRole<HTMLButtonElement>('button', {
        name: 'Delete my account',
      }).disabled,
    ).toBe(true)
  },
)

it('signs out and returns to sign-in after deletion for the unchanged owner', async () => {
  const finish = await startDeletion()
  sdk.signOut.mockImplementationOnce(async () => {
    sdk.getSession.mockResolvedValue({ data: { session: null }, error: null })
    receiveSession('SIGNED_OUT', null)
    return { error: null }
  })

  await finish()

  expect(sdk.signOut).toHaveBeenCalledExactlyOnceWith({ scope: 'local' })
  await screen.findByRole('heading', { name: 'Sign in to Fatimania' })
  expect(window.location.pathname).toBe('/sign-in')
})

it('offers sign-out in the single main landmark before the destructive form', async () => {
  fixtureFetch()
  sdk.signOut
    .mockResolvedValueOnce({ error: new Error('fixture failure') })
    .mockImplementationOnce(async () => {
      sdk.getSession.mockResolvedValue({ data: { session: null }, error: null })
      receiveSession('SIGNED_OUT', null)
      return { error: null }
    })
  render(<App />)
  await screen.findByText('Email: first@example.test')

  const landmarks = screen.getAllByRole('main')
  expect(landmarks).toHaveLength(1)
  const accountMain = within(landmarks[0])
  const signOut = accountMain.getByRole('button', { name: 'Sign out' })
  const password = accountMain.getByLabelText('Current password')
  expect(
    signOut.compareDocumentPosition(password) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()

  fireEvent.click(signOut)
  expect((await accountMain.findByRole('alert')).textContent).toContain(
    'Could not confirm sign out.',
  )
  expect(window.location.pathname).toBe('/account')
  fireEvent.click(accountMain.getByRole('button', { name: 'Sign out' }))

  await screen.findByRole('heading', { name: 'Sign in to Fatimania' })
  expect(window.location.pathname).toBe('/sign-in')
  expect(screen.getAllByRole('main')).toHaveLength(1)
  expect(screen.queryByText('Email: first@example.test')).toBeNull()
  expect(sdk.signOut.mock.calls).toEqual([
    [{ scope: 'local' }],
    [{ scope: 'local' }],
  ])
})
