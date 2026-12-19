import {
  fireEvent,
  render,
  screen,
  waitFor,
  cleanup,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Register } from './register'
afterEach(cleanup)
it('registers a valid email without claiming delivery', async () => {
  const signUp = vi.fn().mockResolvedValue({ error: null })
  render(
    <Register client={{ auth: { signUp } } as unknown as SupabaseClient} />,
  )
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'person@example.com' },
  })
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'a long password' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
  await waitFor(() =>
    expect(screen.getByRole('status').textContent).toContain('may'),
  )
  expect(signUp).toHaveBeenCalledOnce()
})
