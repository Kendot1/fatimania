import type { SupabaseClient } from '@supabase/supabase-js'

// The caller must supply the expected purpose independently of URL parameters.
export async function confirmAuthorization(
  client: SupabaseClient,
  purpose: 'signup' | 'recovery',
  authorization: { tokenHash: string; type: string },
): Promise<boolean> {
  if (!authorization.tokenHash || authorization.type !== purpose) return false
  try {
    const { error } = await client.auth.verifyOtp({
      token_hash: authorization.tokenHash,
      type: purpose,
    })
    return !error
  } catch {
    return false
  }
}

export function readConfirmationAuthorization(search: string): {
  tokenHash: string
  type: string
} {
  const params = new URLSearchParams(search)
  return {
    tokenHash: params.get('token_hash') ?? '',
    type: params.get('type') ?? '',
  }
}
