import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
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
let receiveSession: (event: AuthChangeEvent, session: Session | null) => void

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
  return async (status = 204) => {
    await act(async () => finish(new Response(null, { status })))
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

const deletionNotice = 'Your account was permanently deleted.'

function signOutLocally() {
  sdk.getSession.mockResolvedValue({ data: { session: null }, error: null })
  receiveSession('SIGNED_OUT', null)
}

function moveTo(path: string) {
  act(() => {
    window.history.pushState(null, '', path)
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
}

it.each(['hard reload', 'browser back', 'restored page'] as const)(
  'announces confirmed deletion on sign-in before remote sign-out, without replay after %s',
  async (nextVisit) => {
    const finish = await startDeletion()
    let finishLogout!: (value: { error: Error }) => void
    sdk.signOut.mockImplementationOnce(() => {
      signOutLocally()
      receiveSession('SIGNED_OUT', null)
      return new Promise((resolve) => {
        finishLogout = resolve
      })
    })

    await finish()
    await screen.findByRole('heading', { name: 'Sign in to Fatimania' })
    expect(sdk.signOut).toHaveBeenCalledExactlyOnceWith({ scope: 'local' })
    expect(
      window.location.pathname + window.location.search + window.location.hash,
    ).toBe('/sign-in')
    const notice = screen.getByText(deletionNotice)
    expect(notice.getAttribute('role')).toBe('status')
    expect(document.activeElement).toBe(notice)
    expect(window.history.state?.usr ?? null).toBeNull()
    expect(screen.queryByText('Email: first@example.test')).toBeNull()

    await act(async () => finishLogout({ error: new Error('fixture outage') }))
    expect(screen.getByText(deletionNotice)).toBeTruthy()
    expect(screen.queryByText('fixture outage')).toBeNull()

    if (nextVisit === 'hard reload') {
      cleanup()
      render(<App />)
    } else if (nextVisit === 'browser back') {
      moveTo('/forgot-password')
      await screen.findByRole('heading', { name: 'Recover your password' })
      await act(async () => {
        const popped = new Promise<void>((resolve) =>
          window.addEventListener('popstate', () => resolve(), { once: true }),
        )
        window.history.back()
        await popped
      })
    } else {
      act(() => {
        window.dispatchEvent(
          new PageTransitionEvent('pageshow', { persisted: true }),
        )
      })
    }
    await screen.findByRole('heading', { name: 'Sign in to Fatimania' })
    expect(screen.queryByText(deletionNotice)).toBeNull()
  },
)

it('invalidates a visible deletion notice when a new account signs in and out before React re-renders', async () => {
  const finish = await startDeletion()
  sdk.signOut.mockImplementationOnce(async () => {
    signOutLocally()
    return { error: null }
  })
  await finish()
  const signIn = await screen.findByRole('heading', {
    name: 'Sign in to Fatimania',
  })
  expect(screen.getByText(deletionNotice)).toBeTruthy()

  act(() => {
    receiveSession('SIGNED_IN', second)
    signOutLocally()
  })

  // React can render just the final signed-out snapshot on the existing route.
  expect(screen.getByRole('heading', { name: 'Sign in to Fatimania' })).toBe(
    signIn,
  )
  expect(screen.queryByText(deletionNotice)).toBeNull()
  act(signOutLocally)
  expect(screen.queryByText(deletionNotice)).toBeNull()
})

it('discards a pending deletion notice on an intervening SDK owner switch, before React renders it', async () => {
  const finish = await startDeletion()
  let completeLogout!: (result: { error: null }) => void
  sdk.signOut.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        completeLogout = resolve
      }),
  )
  await finish()
  expect(sdk.signOut).toHaveBeenCalledOnce()
  expect(window.location.pathname).toBe('/account')

  act(() => {
    receiveSession('SIGNED_IN', second)
    signOutLocally()
  })
  await screen.findByRole('heading', { name: 'Sign in to Fatimania' })
  expect(screen.queryByText(deletionNotice)).toBeNull()
  await act(async () => completeLogout({ error: null }))
  expect(screen.queryByText(deletionNotice)).toBeNull()
})

it('drops the pending deletion receipt when the original Account view is abandoned', async () => {
  const finish = await startDeletion()
  let completeLogout!: (result: { error: null }) => void
  sdk.signOut.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        completeLogout = resolve
      }),
  )
  await finish()
  expect(sdk.signOut).toHaveBeenCalledOnce()

  moveTo('/forgot-password')
  await screen.findByRole('heading', { name: 'Recover your password' })
  moveTo('/account')
  await screen.findByText('Email: first@example.test')
  act(signOutLocally)

  await screen.findByRole('heading', { name: 'Sign in to Fatimania' })
  expect(screen.queryByText(deletionNotice)).toBeNull()
  await act(async () => completeLogout({ error: null }))
  expect(screen.queryByText(deletionNotice)).toBeNull()
})

it('does not reserve a success notice for a later sign-out if local deletion cleanup fails', async () => {
  const finish = await startDeletion()
  sdk.signOut.mockResolvedValueOnce({
    error: new Error('fixture local failure'),
  })

  await finish()
  expect(window.location.pathname).toBe('/account')
  expect(screen.getByRole('status').textContent).toContain(
    'Account deletion confirmed.',
  )
  act(signOutLocally)
  await screen.findByRole('heading', { name: 'Sign in to Fatimania' })
  expect(screen.queryByText(deletionNotice)).toBeNull()
})

it.each([200, 400, 500])(
  'does not hand off a deletion confirmation from response %i',
  async (status) => {
    const finish = await startDeletion()
    await finish(status)
    expect(sdk.signOut).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toBeTruthy()
    act(signOutLocally)
    await screen.findByRole('heading', { name: 'Sign in to Fatimania' })
    expect(screen.queryByText(deletionNotice)).toBeNull()
  },
)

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
  expect(screen.queryByText(deletionNotice)).toBeNull()
  expect(sdk.signOut.mock.calls).toEqual([
    [{ scope: 'local' }],
    [{ scope: 'local' }],
  ])
})

it('guides a rejected Account session back to sign-in without signing out automatically', async () => {
  const requests = vi
    .fn()
    .mockResolvedValue(
      Response.json({ error: 'Unauthorized' }, { status: 401 }),
    )
  vi.stubGlobal('fetch', requests)
  sdk.signOut.mockImplementationOnce(async () => {
    signOutLocally()
    return { error: null }
  })
  render(<App />)

  const details = await screen.findByRole('region', { name: 'Account details' })
  expect((await within(details).findByRole('alert')).textContent).toBe(
    'This session can’t access your account. Sign out, then sign in again.',
  )
  expect(
    within(details).queryByRole('button', { name: 'Retry account details' }),
  ).toBeNull()
  expect(within(details).queryByText(/Email:/)).toBeNull()
  expect(sdk.signOut).not.toHaveBeenCalled()
  expect(window.location.pathname).toBe('/account')
  expect(requests.mock.calls.map(([url, init]) => [url, init.method])).toEqual([
    ['/api/v1/account', 'GET'],
  ])

  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  await screen.findByRole('heading', { name: 'Sign in to Fatimania' })
  expect(sdk.signOut).toHaveBeenCalledExactlyOnceWith({ scope: 'local' })
  expect(window.location.pathname).toBe('/sign-in')
  expect(screen.queryByText(deletionNotice)).toBeNull()
})

it('does not apply an old Account read denial after the current session refreshes', async () => {
  let finish!: (response: Response) => void
  const requests = vi
    .fn()
    .mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        finish = resolve
      }),
    )
    .mockResolvedValueOnce(
      Response.json({ email: 'first@example.test', emailConfirmed: true }),
    )
  vi.stubGlobal('fetch', requests)
  render(<App />)
  await waitFor(() => expect(requests).toHaveBeenCalledOnce())

  const refreshed = { ...first, access_token: 'fixture-session-refresh' }
  act(() => receiveSession('TOKEN_REFRESHED', refreshed))
  await screen.findByText('Email: first@example.test')
  await act(async () => {
    finish(Response.json({ error: 'Unauthorized' }, { status: 401 }))
  })

  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByText('Email: first@example.test')).toBeTruthy()
  expect(sdk.signOut).not.toHaveBeenCalled()
})
