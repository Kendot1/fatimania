import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, expect, it, vi } from 'vitest'
import { Register } from './register'
import { SignIn } from './sign-in'

afterEach(cleanup)

function expectFieldError(
  field: HTMLElement,
  role: 'alert' | 'status',
  text: string,
) {
  const error = screen.getByRole(role)
  expect(error.textContent).toBe(text)
  expect(field.getAttribute('aria-invalid')).toBe('true')
  expect(error.id).not.toBe('')
  expect(field.getAttribute('aria-describedby')?.split(' ')).toContain(error.id)
  expect(document.getElementById(error.id)).toBe(error)
}

it('associates the Unicode password-length error with the registration password', async () => {
  const signUp = vi.fn().mockResolvedValue({ error: null })
  render(
    <Register client={{ auth: { signUp } } as unknown as SupabaseClient} />,
  )
  const password = screen.getByLabelText('Password')
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'layout-fixture@example.test' },
  })
  const unicodePassword = 'x'.repeat(10) + String.fromCodePoint(0x1f331)
  fireEvent.change(password, { target: { value: unicodePassword } })
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect(signUp).not.toHaveBeenCalled()
  expectFieldError(
    password,
    'status',
    'Password must be at least 12 characters.',
  )
  expect(
    screen.getByRole('status').classList.contains('auth-message-error'),
  ).toBe(true)
  expect(password.getAttribute('aria-describedby')?.split(' ')).toContain(
    'password-help',
  )

  fireEvent.change(password, { target: { value: unicodePassword + 'x' } })
  expect(password.getAttribute('aria-invalid')).toBeNull()
  expect(password.getAttribute('aria-describedby')).toBe('password-help')
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect((await screen.findByRole('status')).textContent).toContain(
    'If registration can proceed, a confirmation message may be sent.',
  )
  expect(
    screen.getByRole('status').classList.contains('auth-message-error'),
  ).toBe(false)
  expect(signUp).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ password: unicodePassword + 'x' }),
  )
})

it('focuses Email with its error after each invalid confirmation resend', async () => {
  const signInWithPassword = vi.fn()
  const resend = vi.fn().mockResolvedValue({ error: null })
  const client = {
    auth: { signInWithPassword, resend },
  } as unknown as SupabaseClient
  render(<SignIn client={client} signupClient={client} />)
  const email = screen.getByLabelText('Email')
  const password = screen.getByLabelText('Password')
  const submit = screen.getByRole('button', { name: 'Resend confirmation' })

  const descriptionsAtFocus: Array<string | null> = []
  email.addEventListener('focus', () => {
    const id = email.getAttribute('aria-describedby')
    descriptionsAtFocus.push(
      (id && document.getElementById(id)?.textContent) || null,
    )
  })
  const error = 'Enter a valid email address first.'
  for (const value of ['', '', 'not-an-address', 'reader@-school.test']) {
    if (value) fireEvent.change(email, { target: { value } })
    submit.focus()
    fireEvent.click(submit)
    expect(document.activeElement).toBe(email)
    expectFieldError(email, 'alert', error)
    expect(resend).not.toHaveBeenCalled()
  }
  expect(descriptionsAtFocus).toEqual([error, error, error, error])
  expect(password.getAttribute('aria-invalid')).toBeNull()

  fireEvent.change(email, { target: { value: 'layout-fixture@example.test' } })
  expect(email.getAttribute('aria-invalid')).toBeNull()
  expect(email.getAttribute('aria-describedby')).toBeNull()
  fireEvent.click(submit)
  expect((await screen.findByRole('alert')).textContent).toContain(
    'If confirmation is needed, a message may be sent.',
  )
  expect(email.getAttribute('aria-describedby')).toBeNull()
  expect(resend).toHaveBeenCalledOnce()
  expect(signInWithPassword).not.toHaveBeenCalled()
})
