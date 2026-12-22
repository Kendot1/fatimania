import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, expect, it, vi } from 'vitest'
import { Register } from './register'

afterEach(cleanup)

function prepareRegistration(password: string) {
  const signUp = vi.fn().mockResolvedValue({ error: null })
  render(
    <Register client={{ auth: { signUp } } as unknown as SupabaseClient} />,
  )
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'student@example.test' },
  })
  const passwordField = screen.getByLabelText('Password')
  fireEvent.change(passwordField, { target: { value: password } })
  const button = screen.getByRole('button', { name: 'Create account' })
  function submit() {
    button.focus()
    fireEvent.click(button)
  }
  return { signUp, passwordField, submit }
}

it('focuses the linked error on each 11-code-point submission that passes native minlength', () => {
  const { signUp, passwordField, submit } = prepareRegistration(
    'a'.repeat(10) + String.fromCodePoint(0x1f331),
  )
  const errorText = 'Password must be at least 12 characters.'
  const linkedErrorsAtFocus: boolean[] = []
  passwordField.addEventListener('focus', () => {
    const ids = passwordField.getAttribute('aria-describedby')?.split(' ') ?? []
    linkedErrorsAtFocus.push(
      ids.some((id) => document.getElementById(id)?.textContent === errorText),
    )
  })

  submit()
  expect(screen.getByRole('status').textContent).toContain(errorText)
  expect.soft(document.activeElement).toBe(passwordField)
  submit()
  expect.soft(document.activeElement).toBe(passwordField)
  expect(linkedErrorsAtFocus).toEqual([true, true])
  expect(signUp).not.toHaveBeenCalled()
})

it('accepts 12 code points and sends the original password unchanged', async () => {
  const password = 'a'.repeat(11) + String.fromCodePoint(0x1f331)
  const { signUp, submit } = prepareRegistration(password)
  submit()
  expect((await screen.findByRole('status')).textContent).toContain(
    'If registration can proceed',
  )
  expect(signUp).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ password }),
  )
})
