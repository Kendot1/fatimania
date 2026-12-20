import type { Reauthentication } from './provider.js'

export type DeleteInput = {
  userId: string
  password: string
  confirmDeletion: boolean
}

export type DeleteDependencies = {
  verifyPassword(password: string): Promise<Reauthentication>
  deleteUser(
    userId: string,
  ): Promise<
    | 'deleted'
    | 'failed'
    | 'unknown'
    | 'unauthorized'
    | 'unavailable'
    | 'rate_limited'
  >
}

export async function deleteAccount(
  input: DeleteInput,
  dependencies: DeleteDependencies,
) {
  if (!input.confirmDeletion) return 'invalid'
  const verified = await dependencies.verifyPassword(input.password)
  if (verified.kind !== 'verified') return verified.kind
  if (verified.id !== input.userId) return 'reauthentication_failed'
  return dependencies.deleteUser(input.userId)
}
