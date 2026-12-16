import {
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
