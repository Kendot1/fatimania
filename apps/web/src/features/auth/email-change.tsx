import type { SupabaseClient } from '@supabase/supabase-js'
import { useLayoutEffect, useRef, useState } from 'react'

const pendingMessage =
  'Confirmation link accepted. Please proceed to confirm link sent to the other email'

function readCallback(): Callback | null {
  const url = new URL(window.location.href)
  const params = url.searchParams
  const code = params.get('code')
  const tokenHash = params.get('token_hash')
  const type = params.get('type')
  const flowId = params.get('sb_flow_id')
  const fragment = new URLSearchParams(url.hash.slice(1))
  const error =
    params.has('error') || params.has('error_code') || fragment.has('error')
  const pending =
    !error &&
    [...params.keys()].every(
      (key) => key === 'message' || key === 'sb_flow_id',
    ) &&
    params.getAll('message').length === 1 &&
    params.getAll('sb_flow_id').length <= 1 &&
    (flowId === null || /^[A-Za-z0-9_-]{8,64}$/.test(flowId)) &&
    params.get('message') === pendingMessage &&
    fragment.size === 2 &&
    [...fragment.keys()].every((key) => key === 'message' || key === 'sb') &&
    fragment.get('message') === pendingMessage &&
    fragment.has('sb') &&
    fragment.get('sb') === ''
  const valid =
    !error &&
    ((code &&
      params.getAll('code').length === 1 &&
      [...params.keys()].every(
        (key) => key === 'code' || key === 'sb_flow_id',
      ) &&
      params.getAll('sb_flow_id').length <= 1 &&
      (flowId === null || /^[A-Za-z0-9_-]{8,64}$/.test(flowId)) &&
      /^[A-Za-z0-9_-]{1,128}$/.test(code) &&
      (fragment.size === 0 ||
        (fragment.size === 1 &&
          fragment.has('sb') &&
          fragment.get('sb') === ''))) ||
      (tokenHash &&
        type === 'email_change' &&
        !fragment.size &&
        params.getAll('token_hash').length === 1 &&
        params.getAll('type').length === 1 &&
        [...params.keys()].every(
          (key) => key === 'token_hash' || key === 'type',
        ) &&
        /^[A-Za-z0-9_-]{1,256}$/.test(tokenHash)))
  window.history.replaceState(window.history.state, '', url.pathname)
  if (pending) return { pending: true }
  return valid
    ? {
        pending: false,
        code: code ?? undefined,
        flowId: flowId ?? undefined,
        tokenHash: tokenHash ?? undefined,
      }
    : null
}

type Callback = {
  pending: boolean
  code?: string
  flowId?: string
  tokenHash?: string
}

export function EmailChangeCallback({ client }: { client: SupabaseClient }) {
  const [callback] = useState<Callback | null>(() => {
    const value = readCallback()
    if (value) return value
    return readCallback()
  })
  const started = useRef(false)
  const [state, setState] = useState<
    'pending' | 'guidance' | 'complete' | 'invalid'
  >(callback?.pending ? 'guidance' : callback ? 'pending' : 'invalid')

  useLayoutEffect(() => {
    if (!callback || callback.pending || started.current) return
    started.current = true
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
        setState(
          result.error
            ? 'invalid'
            : result.data.user
              ? 'complete'
              : callback.code
                ? 'guidance'
                : 'invalid',
        )
      } catch {
        setState('invalid')
      }
    })()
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
