import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  cleanup,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SignIn, SignOut } from './sign-in'
afterEach(cleanup)
it('shows the same safe error for rejected sign in', async () => {
  const signInWithPassword = vi
    .fn()
    .mockResolvedValue({ error: new Error('private provider detail') })
  const client = { auth: { signInWithPassword } } as unknown as SupabaseClient
  render(<SignIn client={client} signupClient={client} />)
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'person@example.com' },
  })
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'example password' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  await waitFor(() =>
    expect(screen.getByRole('alert').textContent).toContain(
      'Unable to sign in',
    ),
  )
  expect(screen.queryByText('private provider detail')).toBeNull()
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'corrected@example.test' },
  })
  expect(screen.getByRole('alert').textContent).toContain('Unable to sign in')
})

it('signs out only the current session and handles a failed request', async () => {
  const signOut = vi
    .fn()
    .mockResolvedValueOnce({ error: new Error('private') })
    .mockResolvedValueOnce({ error: null })
  const done = vi.fn()
  const client = { auth: { signOut } } as unknown as SupabaseClient
  render(<SignOut client={client} onSignedOut={done} />)
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(done).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  await waitFor(() => expect(done).toHaveBeenCalledOnce())
  expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
})

it('offers generic confirmation resend without requiring a password', async () => {
  const resend = vi.fn().mockResolvedValue({ error: null })
  const client = { auth: { resend } } as unknown as SupabaseClient
  render(<SignIn client={client} signupClient={client} />)
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'person@example.test' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Resend confirmation' }))
  await waitFor(() => expect(resend).toHaveBeenCalledOnce())
  expect(screen.getByRole('alert').textContent).toContain('may be sent')
})

it.each([
  ['successful', null],
  ['failed', new Error('private detail')],
] as const)(
  'clears the %s resend outcome when the email is edited',
  async (_, error) => {
    const resend = vi.fn().mockResolvedValue({ error })
    const client = { auth: { resend } } as unknown as SupabaseClient
    render(<SignIn client={client} signupClient={client} />)
    const email = screen.getByLabelText('Email')
    const edit = (value: string) =>
      fireEvent.change(email, { target: { value } })
    edit('first@example.test')
    fireEvent.click(screen.getByRole('button', { name: 'Resend confirmation' }))
    expect((await screen.findByRole('alert')).textContent).toContain(
      'may be sent',
    )
    edit('second@example.test')
    expect(screen.queryByRole('alert')).toBeNull()
    edit('first@example.test')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(resend).toHaveBeenCalledTimes(1)
    expect(resend.mock.calls[0][0].email).toBe('first@example.test')
  },
)

it('ignores a late resend result if the address changed before its reply', async () => {
  const { response, finish } = deferredAuthResult()
  const resend = vi.fn().mockReturnValue(response)
  const client = { auth: { resend } } as unknown as SupabaseClient
  render(<SignIn client={client} signupClient={client} />)
  const email = screen.getByLabelText('Email') as HTMLInputElement
  const edit = (value: string) => fireEvent.change(email, { target: { value } })
  edit('first@example.test')
  fireEvent.click(screen.getByRole('button', { name: 'Resend confirmation' }))
  expect(email.readOnly).toBe(true)
  // A controlled value may change programmatically even though typing is locked.
  edit('second@example.test')
  await act(async () => finish({ error: null }))
  expect(email.value).toBe('second@example.test')
  expect(email.readOnly).toBe(false)
  expect(screen.queryByRole('alert')).toBeNull()
  edit('first@example.test')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(resend).toHaveBeenCalledTimes(1)
})

function deferredAuthResult() {
  let finish!: (result: { error: Error | null }) => void
  const response = new Promise<{ error: Error | null }>((resolve) => {
    finish = resolve
  })
  return { response, finish }
}

it('identifies a pending resend without implying sign-in or hiding a failed outcome', async () => {
  const { response, finish } = deferredAuthResult()
  const resend = vi
    .fn()
    .mockResolvedValueOnce({ error: null })
    .mockImplementation(() => response)
  const signInWithPassword = vi.fn()
  const client = { auth: { signInWithPassword } } as unknown as SupabaseClient
  const signupClient = { auth: { resend } } as unknown as SupabaseClient
  render(<SignIn client={client} signupClient={signupClient} />)
  const status = screen.queryByRole('status')
  const signInButton = screen.getByRole('button', {
    name: 'Sign in',
  }) as HTMLButtonElement
  const resendButton = screen.getByRole('button', {
    name: 'Resend confirmation',
  }) as HTMLButtonElement
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'person@example.test' },
  })

  fireEvent.click(resendButton)
  expect((await screen.findByRole('alert')).textContent).toBe(
    'If confirmation is needed, a message may be sent. Please try again later if needed.',
  )

  act(() => {
    resendButton.click()
    resendButton.click()
    fireEvent.submit(signInButton.form!)
  })

  const email = screen.getByLabelText('Email') as HTMLInputElement
  const password = screen.getByLabelText('Password') as HTMLInputElement
  expect(email.readOnly).toBe(true)
  expect(password.readOnly).toBe(false)
  fireEvent.change(password, { target: { value: 'typed during resend' } })
  expect(resendButton.textContent).toBe('Requesting confirmation…')
  expect(signInButton.textContent).toBe('Sign in')
  expect(screen.getByRole('status')).toBe(status)
  expect(status?.textContent).toBe('Requesting confirmation…')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(resendButton.disabled).toBe(true)
  expect(signInButton.disabled).toBe(true)
  expect(resend).toHaveBeenCalledTimes(2)
  expect(resend).toHaveBeenCalledWith({
    type: 'signup',
    email: 'person@example.test',
    options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
  })
  expect(signInWithPassword).not.toHaveBeenCalled()

  await act(async () => finish({ error: new Error('private resend detail') }))

  expect(screen.getByRole('alert').textContent).toBe(
    'We couldn’t complete that request. If confirmation is needed, a message may be sent. Please try again later.',
  )
  expect(screen.queryByText('private resend detail')).toBeNull()
  expect(status?.textContent).toBe('')
  expect(resendButton.disabled).toBe(false)
  expect(signInButton.disabled).toBe(false)
  expect(resendButton.textContent).toBe('Resend confirmation')
  expect(email.readOnly).toBe(false)
  expect(password.value).toBe('typed during resend')
})

it('identifies sign-in progress and prevents duplicate or overlapping requests before disabled buttons render', async () => {
  const { response, finish } = deferredAuthResult()
  const signInWithPassword = vi.fn(() => response)
  const resend = vi.fn()
  const onSignedIn = vi.fn()
  const client = { auth: { signInWithPassword } } as unknown as SupabaseClient
  const signupClient = { auth: { resend } } as unknown as SupabaseClient
  render(
    <SignIn
      client={client}
      signupClient={signupClient}
      onSignedIn={onSignedIn}
    />,
  )
  const signInButton = screen.getByRole('button', {
    name: 'Sign in',
  }) as HTMLButtonElement
  const resendButton = screen.getByRole('button', {
    name: 'Resend confirmation',
  }) as HTMLButtonElement
  const password = screen.getByLabelText('Password') as HTMLInputElement
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'person@example.test' },
  })
  fireEvent.change(password, { target: { value: 'synthetic password' } })

  act(() => {
    fireEvent.submit(signInButton.form!)
    fireEvent.submit(signInButton.form!)
    resendButton.click()
  })

  const email = screen.getByLabelText('Email') as HTMLInputElement
  expect(email.readOnly).toBe(true)
  expect(password.readOnly).toBe(true)
  expect(signInWithPassword).toHaveBeenCalledOnce()
  expect(signInWithPassword).toHaveBeenCalledWith({
    email: 'person@example.test',
    password: 'synthetic password',
  })
  expect(resend).not.toHaveBeenCalled()
  expect(screen.getByRole('status').textContent).toBe('Signing in…')
  expect(signInButton.textContent).toBe('Signing in…')
  expect(resendButton.textContent).toBe('Resend confirmation')
  expect(signInButton.disabled).toBe(true)
  expect(resendButton.disabled).toBe(true)

  await act(async () => finish({ error: null }))

  expect(onSignedIn).toHaveBeenCalledOnce()
  expect(email.readOnly).toBe(false)
  expect(password.readOnly).toBe(false)
  expect(password.value).toBe('')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('status').textContent).toBe('')
  expect(signInButton.disabled).toBe(false)
  expect(resendButton.disabled).toBe(false)
})
