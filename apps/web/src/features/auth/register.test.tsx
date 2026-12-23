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

it.each([
  { outcome: 'accepted reply', error: null, reject: false },
  {
    outcome: 'provider refusal',
    error: new Error('Synthetic provider detail'),
    reject: false,
  },
  {
    outcome: 'unknown transport result',
    error: new Error('Synthetic provider detail'),
    reject: true,
  },
])(
  'keeps the submitted fields and registers once while the response is pending ($outcome)',
  async ({ error, reject }) => {
    let finish!: (value: { error: Error | null }) => void
    let fail!: (reason: Error | null) => void
    const response = new Promise<{ error: Error | null }>(
      (resolve, rejectResponse) => {
        finish = resolve
        fail = rejectResponse
      },
    )
    const signUp = vi
      .fn()
      .mockReturnValueOnce(response)
      .mockResolvedValue({ error: null })
    render(
      <Register client={{ auth: { signUp } } as unknown as SupabaseClient} />,
    )

    const email = screen.getByLabelText('Email') as HTMLInputElement
    const password = screen.getByLabelText('Password') as HTMLInputElement
    fireEvent.change(email, { target: { value: 'pending@example.test' } })
    fireEvent.change(password, { target: { value: 'synthetic-long-password' } })
    password.focus()
    const form = email.closest('form')!
    act(() => {
      form.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      )
      form.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      )
    })

    expect.soft(signUp).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        email: 'pending@example.test',
        password: 'synthetic-long-password',
      }),
    )
    expect.soft(email.readOnly).toBe(true)
    expect.soft(password.readOnly).toBe(true)
    expect.soft(document.activeElement).toBe(password)
    expect
      .soft(
        screen.queryByText('Submitting registration…', {
          selector: '[aria-live="polite"]',
        }),
      )
      .not.toBeNull()

    if (reject) fail(error)
    else finish({ error })
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain(
        error
          ? 'We couldn’t confirm the request'
          : 'If registration can proceed',
      ),
    )
    expect(email.value).toBe('pending@example.test')
    expect(email.readOnly).toBe(false)
    expect(password.readOnly).toBe(false)
    expect(password.value).toBe('')
    expect(screen.queryByText('Synthetic provider detail')).toBeNull()

    fireEvent.change(email, { target: { value: 'corrected@example.test' } })
    expect(screen.queryByRole('status')).toBeNull()
    expect(signUp).toHaveBeenCalledTimes(1)

    if (reject) {
      // A later deliberate submission must not be stuck behind the old request.
      fireEvent.change(password, {
        target: { value: 'synthetic-long-password' },
      })
      fireEvent.submit(form)
      await waitFor(() => expect(signUp).toHaveBeenCalledTimes(2))
      expect(signUp).toHaveBeenLastCalledWith(
        expect.objectContaining({ email: 'corrected@example.test' }),
      )
      await waitFor(() =>
        expect(screen.getByRole('status').textContent).toContain(
          'confirmation message may be sent',
        ),
      )
    }
  },
)
