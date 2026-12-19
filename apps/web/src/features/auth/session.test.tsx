import { render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { AuthProvider, useAuth, safeRedirect } from './session'
import type { SupabaseClient } from '@supabase/supabase-js'

it('initializes before exposing a restored session', async () => {
  let resolve!: (value: unknown) => void
  const getSession = vi.fn(
    () =>
      new Promise((done) => {
        resolve = done
      }),
  )
  const client = {
    auth: {
      getSession,
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe() {} } },
      }),
    },
  } as unknown as SupabaseClient
  function State() {
    return <p>{useAuth().status}</p>
  }
  render(
    <AuthProvider client={client}>
      <State />
    </AuthProvider>,
  )
  expect(screen.getByText('initializing')).toBeTruthy()
  resolve({ data: { session: null }, error: null })
  await waitFor(() => expect(screen.getByText('unauthenticated')).toBeTruthy())
})

it('accepts only explicitly allowed local redirects', () => {
  expect(safeRedirect('/account')).toBe('/account')
  expect(safeRedirect('//evil.example')).toBe('/account')
  expect(safeRedirect('/account?next=https://evil.example')).toBe('/account')
})
