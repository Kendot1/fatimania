import {
  fireEvent,
  render,
  screen,
  waitFor,
  cleanup,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ForgotPassword } from './recovery'
afterEach(cleanup)
it('gives the same safe response when recovery request fails', async () => {
  const resetPasswordForEmail = vi
    .fn()
    .mockRejectedValue(new Error('private detail'))
  render(
    <ForgotPassword
      client={{ auth: { resetPasswordForEmail } } as unknown as SupabaseClient}
    />,
  )
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'person@example.com' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Request recovery' }))
  await waitFor(() =>
    expect(screen.getByRole('status').textContent).toContain('may'),
  )
  expect(screen.queryByText('private detail')).toBeNull()
})
