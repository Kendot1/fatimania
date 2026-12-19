import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { useLayoutEffect, useState } from 'react'
import { z } from 'zod'

type EmailLinkPurpose = 'signup' | 'recovery'

export function createEmailLinkClients(url: string, publicKey: string) {
  function create(purpose: EmailLinkPurpose) {
    const storageKey = `fatimania:${new URL(url).href}:${purpose}`
    let session: string | null = null
    // Keep the SDK verifier across email navigation, but never persist or share its session.
    const storage = {
      getItem: (key: string) =>
        key === storageKey ? session : localStorage.getItem(key),
      setItem: (key: string, value: string) => {
        if (key === storageKey) session = value
        else localStorage.setItem(key, value)
      },
      removeItem: (key: string) => {
        if (key === storageKey) session = null
        else localStorage.removeItem(key)
      },
    }
    return createClient(url, publicKey, {
      auth: {
        experimental: { appendPkceFlowIdToRedirects: true },
        storageKey,
        storage,
        flowType: 'pkce',
        detectSessionInUrl: false,
        autoRefreshToken: false,
      },
    })
  }
  return { signup: create('signup'), recovery: create('recovery') }
}

const codeSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/)

export function useEmailLinkCode(purpose: EmailLinkPurpose = 'recovery') {
  const [callback, setCallback] = useState(() => {
    const { search, hash } = window.location
    const params = new URLSearchParams(search)
    const fragment = new URLSearchParams(hash.slice(1))
    const errorCode = params.has('error_code')
    const oauthError = fragment.has('error')
    const flowId = params.get('sb_flow_id')
    if (
      errorCode ||
      oauthError ||
      params.getAll('sb_flow_id').length > 1 ||
      (flowId !== null && !/^[A-Za-z0-9_-]{8,64}$/.test(flowId)) ||
      (hash &&
        !(
          fragment.size === 2 &&
          fragment.has('message') &&
          fragment.has('sb') &&
          fragment.get('sb') === ''
        )) ||
      [...params.keys()].some(
        (key) => key !== 'code' && key !== 'type' && key !== 'sb_flow_id',
      ) ||
      params.getAll('code').length !== 1 ||
      (params.has('type') &&
        (params.getAll('type').length !== 1 || params.get('type') !== purpose))
    )
      return { code: null, flowId: undefined }
    const code = codeSchema.safeParse(params.get('code')).data ?? null
    return { code, flowId: code ? (flowId ?? undefined) : undefined }
  })

  useLayoutEffect(() => {
    if (window.location.search || window.location.hash) {
      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname,
      )
    }
  }, [])

  return [
    callback.code,
    callback.flowId,
    (code: string | null) =>
      setCallback({ code, flowId: code ? callback.flowId : undefined }),
  ] as const
}

export async function exchangeEmailLink(
  client: SupabaseClient,
  purpose: EmailLinkPurpose,
  code: string,
  flowId?: string,
) {
  try {
    const { data, error } = flowId
      ? await client.auth.exchangeCodeForSession(code, { flowId })
      : await client.auth.exchangeCodeForSession(code)
    if (error || !data.session) return false
  } catch {
    return false
  }

  try {
    const { data, error } = await client.auth.getClaims()
    const expected = purpose === 'signup' ? 'email/signup' : 'recovery'
    const methods = data?.claims.amr
    if (
      !error &&
      methods?.some(
        (entry) => typeof entry !== 'string' && entry.method === expected,
      )
    )
      return true
  } catch {
    // An unverified authentication method cannot authorize this action.
  }

  await discardEmailLinkSession(client)
  return false
}

export async function discardEmailLinkSession(client: SupabaseClient) {
  try {
    await client.auth.signOut({ scope: 'local' })
  } catch {
    // The isolated SDK session is cleared locally even if server sign-out fails.
  }
}
