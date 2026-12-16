import type { Reauthentication } from './provider.js'

export type AccountProvider = {
  verifyPassword(password: string): Promise<Reauthentication>
  requestEmailChange(
    email: string,
  ): Promise<'accepted' | 'failed' | 'unknown' | 'unauthorized'>
}

export type EmailChangeInput = {
  userId: string
  email: string
  currentPassword: string
  newEmail: string
}

export async function requestEmailChange(
  input: EmailChangeInput,
  provider: AccountProvider,
) {
  const verified = await provider.verifyPassword(input.currentPassword)
  if (verified.kind !== 'verified') return verified.kind
  if (verified.id !== input.userId) return 'reauthentication_failed'
  if (input.email.toLowerCase() === input.newEmail.toLowerCase())
    return 'invalid'
  return provider.requestEmailChange(input.newEmail)
}
