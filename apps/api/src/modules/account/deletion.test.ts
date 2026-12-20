import { describe, expect, it, vi } from 'vitest'
import { deleteAccount } from './deletion.js'

describe('deleteAccount', () => {
  it('requires explicit confirmation before provider operations', async () => {
    const verify = vi.fn()
    await expect(
      deleteAccount(
        { userId: 'caller', password: 'long-password', confirmDeletion: false },
        { verifyPassword: verify, deleteUser: vi.fn() },
      ),
    ).resolves.toBe('invalid')
    expect(verify).not.toHaveBeenCalled()
  })

  it('deletes only the verified caller after account-bound password verification', async () => {
    const verifyPassword = vi.fn(
      async () => ({ kind: 'verified', id: 'caller' }) as const,
    )
    const deleteUser = vi.fn(async () => 'deleted' as const)
    await expect(
      deleteAccount(
        { userId: 'caller', password: 'long-password', confirmDeletion: true },
        { verifyPassword, deleteUser },
      ),
    ).resolves.toBe('deleted')
    expect(deleteUser).toHaveBeenCalledWith('caller')
  })

  it('rejects a password verification for another account', async () => {
    const deleteUser = vi.fn()
    await expect(
      deleteAccount(
        { userId: 'caller', password: 'long-password', confirmDeletion: true },
        {
          verifyPassword: async () =>
            ({ kind: 'verified', id: 'other' }) as const,
          deleteUser,
        },
      ),
    ).resolves.toBe('reauthentication_failed')
    expect(deleteUser).not.toHaveBeenCalled()
  })

  it('does not report success for provider errors or unknown outcomes', async () => {
    await expect(
      deleteAccount(
        { userId: 'caller', password: 'long-password', confirmDeletion: true },
        {
          verifyPassword: async () =>
            ({ kind: 'verified', id: 'caller' }) as const,
          deleteUser: async () => 'failed',
        },
      ),
    ).resolves.toBe('failed')
    await expect(
      deleteAccount(
        { userId: 'caller', password: 'long-password', confirmDeletion: true },
        {
          verifyPassword: async () =>
            ({ kind: 'verified', id: 'caller' }) as const,
          deleteUser: async () => 'unknown',
        },
      ),
    ).resolves.toBe('unknown')
  })
})
