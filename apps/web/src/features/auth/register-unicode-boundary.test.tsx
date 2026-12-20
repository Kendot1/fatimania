import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, expect, it, vi } from 'vitest'
import { Register } from './register'

afterEach(cleanup)

function submitRegistration(password: string) {
  const signUp = vi.fn().mockResolvedValue({ error: null })
  render(
    <Register client={{ auth: { signUp } } as unknown as SupabaseClient} />,
  )
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'student@example.test' },
  })
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: password },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
  return signUp
}

it('rejects 11 code points even when they occupy 12 UTF-16 code units', async () => {
  const signUp = submitRegistration(
    'a'.repeat(10) + String.fromCodePoint(0x1f331),
  )
  expect((await screen.findByRole('status')).textContent).toContain(
    'Password must be at least 12 characters.',
  )
  expect(signUp).not.toHaveBeenCalled()
})

it('accepts 12 code points and sends the original password unchanged', async () => {
  const password = 'a'.repeat(11) + String.fromCodePoint(0x1f331)
  const signUp = submitRegistration(password)
  expect((await screen.findByRole('status')).textContent).toContain(
    'If registration can proceed',
  )
  expect(signUp).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ password }),
  )
})
