import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SignIn } from './sign-in'
afterEach(cleanup)
it('shows the same safe error for rejected sign in', async () => {
 const signInWithPassword = vi.fn().mockResolvedValue({ error: new Error('private provider detail') })
 const client = { auth: { signInWithPassword } } as unknown as SupabaseClient
 render(<SignIn client={client} signupClient={client} />)
 fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'person@example.com' } })
 fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'example password' } })
 fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
 await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Unable to sign in'))
 expect(screen.queryByText('private provider detail')).toBeNull()
})
