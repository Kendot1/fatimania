import {
  fireEvent,
  render,
  screen,
  waitFor,
  cleanup,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SignIn } from './sign-in'
import { ForgotPassword } from './recovery'
import { Register } from './register'

afterEach(cleanup)

it('supports keyboard form submission with labeled sign-in fields and pending feedback', async () => {
  let finish!: (value: { error: null }) => void
  const signInWithPassword = vi.fn(
    () =>
      new Promise<{ error: null }>((resolve) => {
        finish = resolve
      }),
  )
  const client = { auth: { signInWithPassword } } as unknown as SupabaseClient
  render(<SignIn client={client} signupClient={client} />)
  const email = screen.getByRole('textbox', { name: 'Email' })
  const password = screen.getByLabelText('Password')
  expect(email.getAttribute('type')).toBe('email')
  expect(password.getAttribute('autocomplete')).toBe('current-password')
  fireEvent.change(email, { target: { value: 'reader@example.test' } })
  fireEvent.change(password, { target: { value: 'sample password' } })
  fireEvent.submit(email.closest('form')!)
  expect(
    (
      (await screen.findByRole('button', {
        name: 'Signing in…',
      })) as HTMLButtonElement
    ).disabled,
  ).toBe(true)
  finish({ error: null })
  await waitFor(() => expect(signInWithPassword).toHaveBeenCalledOnce())
})

it('announces a generic sign-in failure accessibly', async () => {
  const client = {
    auth: {
      signInWithPassword: vi
        .fn()
        .mockResolvedValue({ error: new Error('sensitive') }),
    },
  } as unknown as SupabaseClient
  render(<SignIn client={client} signupClient={client} />)
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'reader@example.test' },
  })
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'bad password' },
  })
  fireEvent.submit(screen.getByLabelText('Email').closest('form')!)
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Unable to sign in',
  )
  expect(screen.queryByText('sensitive')).toBeNull()
})

it('provides labeled registration inputs and polite non-enumerating confirmation', async () => {
  const signUp = vi.fn().mockResolvedValue({ error: null })
  const client = { auth: { signUp } } as unknown as SupabaseClient
  render(<Register client={client} />)
  expect(screen.getByLabelText('Email').getAttribute('type')).toBe('email')
  expect(
    screen.getByLabelText('Password').getAttribute('aria-describedby'),
  ).toBe('password-help')
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'new@example.test' },
  })
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'a sufficiently long password' },
  })
  fireEvent.submit(screen.getByLabelText('Email').closest('form')!)
  expect((await screen.findByRole('status')).textContent).toContain(
    'confirmation message may be sent',
  )
  expect(signUp).toHaveBeenCalledOnce()
})

it('announces recovery completion and keeps its response generic on provider failure', async () => {
  const resetPasswordForEmail = vi
    .fn()
    .mockRejectedValue(new Error('provider detail'))
  const client = {
    auth: { resetPasswordForEmail },
  } as unknown as SupabaseClient
  render(<ForgotPassword client={client} />)
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'reader@example.test' },
  })
  fireEvent.submit(screen.getByLabelText('Email').closest('form')!)
  await waitFor(() =>
    expect(screen.getByRole('status').textContent).toBe(
      'If recovery is available, a message may be sent. Check your email or try again later.',
    ),
  )
  expect(screen.queryByText('provider detail')).toBeNull()
})
