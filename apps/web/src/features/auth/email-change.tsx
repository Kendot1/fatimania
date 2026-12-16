import type { SupabaseClient } from '@supabase/supabase-js'
import { useLayoutEffect, useState } from 'react'

function readCallback() {
  const url = new URL(window.location.href)
  const params = url.searchParams
  const code = params.get('code')
  const tokenHash = params.get('token_hash')
  const type = params.get('type')
  const flowId = params.get('sb_flow_id')
  const pendingMessage =
    'Confirmation link accepted. Please proceed to confirm link sent to the other email'
  const fragment = new URLSearchParams(url.hash.slice(1))
  const pending =
    params.size === 1 &&
    params.get('message') === pendingMessage &&
    fragment.size === 2 &&
    fragment.get('message') === pendingMessage &&
    fragment.has('sb')
  const valid =
    !url.hash &&
    ((code &&
      params.getAll('code').length === 1 &&
      [...params.keys()].every(
        (key) => key === 'code' || key === 'sb_flow_id',
      ) &&
      (!params.has('sb_flow_id') ||
        (params.getAll('sb_flow_id').length === 1 &&
          /^[A-Za-z0-9_-]{8,64}$/.test(flowId ?? ''))) &&
      /^[A-Za-z0-9_-]{1,128}$/.test(code)) ||
      (tokenHash &&
        type === 'email_change' &&
        [...params.keys()].every(
          (key) => key === 'token_hash' || key === 'type',
        ) &&
        /^[A-Za-z0-9_-]{1,256}$/.test(tokenHash)))
  window.history.replaceState(window.history.state, '', url.pathname)
  return pending
    ? {
        pending: true,
        code: undefined,
        flowId: undefined,
        tokenHash: undefined,
      }
    : valid
      ? {
          pending: false,
          code: code ?? undefined,
          flowId: flowId ?? undefined,
          tokenHash: tokenHash ?? undefined,
        }
      : null
}

export function EmailChangeCallback({ client }: { client: SupabaseClient }) {
  const [callback] = useState(readCallback)
  const [state, setState] = useState<
    'pending' | 'guidance' | 'complete' | 'invalid'
  >(callback?.pending ? 'guidance' : callback ? 'pending' : 'invalid')

  useLayoutEffect(() => {
    if (!callback || callback.pending) return
    let active = true
    void (async () => {
      try {
        const result = callback.code
          ? callback.flowId
            ? await client.auth.exchangeCodeForSession(callback.code, {
                flowId: callback.flowId,
              })
            : await client.auth.exchangeCodeForSession(callback.code)
          : await client.auth.verifyOtp({
              token_hash: callback.tokenHash!,
              type: 'email_change',
            })
        if (active)
          setState(
            !result.error && Boolean(result.data.user) ? 'complete' : 'invalid',
          )
      } catch {
        if (active) setState('invalid')
      }
    })()
    return () => {
      active = false
    }
  }, [callback, client])

  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1>Confirm email change</h1>
      {state === 'pending' && (
        <p role="status">Checking your email-change link…</p>
      )}
      {state === 'guidance' && (
        <p role="status">
          Check both email addresses for confirmation instructions, then sign in
          and check your account. This page cannot verify the change by itself.
        </p>
      )}
      {state === 'complete' && (
        <p role="status">
          Email change confirmed. You can sign in with your updated email.
        </p>
      )}
      {state === 'invalid' && (
        <p role="alert">
          We couldn’t verify this email-change link. Sign in and check your
          account, or request another email change.
        </p>
      )}
      <a
        className="inline-flex min-h-11 items-center underline"
        href="/sign-in"
      >
        Sign in
      </a>
    </main>
  )
}
