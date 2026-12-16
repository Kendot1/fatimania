import { expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { confirmAuthorization } from './confirm'
it('rejects a wrong purpose without invoking the provider', async () => {
  const verifyOtp = vi.fn()
  const client = { auth: { verifyOtp } } as unknown as SupabaseClient
  expect(
    await confirmAuthorization(client, 'signup', {
      tokenHash: 'example',
      type: 'recovery',
    }),
  ).toBe(false)
  expect(verifyOtp).not.toHaveBeenCalled()
})
it('passes a matching purpose to the provider', async () => {
  const verifyOtp = vi.fn().mockResolvedValue({ error: null })
  const client = { auth: { verifyOtp } } as unknown as SupabaseClient
  expect(
    await confirmAuthorization(client, 'signup', {
      tokenHash: 'example',
      type: 'signup',
    }),
  ).toBe(true)
  expect(verifyOtp).toHaveBeenCalledWith({
    token_hash: 'example',
    type: 'signup',
  })
})
