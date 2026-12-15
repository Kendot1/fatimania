import { describe, expect, it, vi } from 'vitest'
import { deleteAccount } from './deletion.js'

describe('deleteAccount', () => {
  it('requires explicit confirmation before provider operations', async () => {
    const verify = vi.fn()
    await expect(deleteAccount({ userId: 'caller', password: 'long-password', confirmDeletion: false }, { verifyPassword: verify, deleteUser: vi.fn() })).resolves.toEqual({ kind: 'invalid' })
    expect(verify).not.toHaveBeenCalled()
  })

  it('deletes only the verified caller after account-bound password verification', async () => {
    const verifyPassword = vi.fn(async () => ({ id: 'caller' }))
    const deleteUser = vi.fn(async () => ({ error: null }))
    await expect(deleteAccount({ userId: 'caller', password: 'long-password', confirmDeletion: true }, { verifyPassword, deleteUser })).resolves.toEqual({ kind: 'deleted' })
    expect(deleteUser).toHaveBeenCalledWith('caller')
  })

  it('rejects a password verification for another account', async () => {
    const deleteUser = vi.fn()
    await expect(deleteAccount({ userId: 'caller', password: 'long-password', confirmDeletion: true }, { verifyPassword: async () => ({ id: 'other' }), deleteUser })).resolves.toEqual({ kind: 'reauthentication_failed' })
    expect(deleteUser).not.toHaveBeenCalled()
  })

  it('does not report success for provider errors or unknown outcomes', async () => {
    await expect(deleteAccount({ userId: 'caller', password: 'long-password', confirmDeletion: true }, { verifyPassword: async () => ({ id: 'caller' }), deleteUser: async () => ({ error: new Error('failure') }) })).resolves.toEqual({ kind: 'failed' })
    await expect(deleteAccount({ userId: 'caller', password: 'long-password', confirmDeletion: true }, { verifyPassword: async () => ({ id: 'caller' }), deleteUser: async () => { throw new Error('unknown') } })).resolves.toEqual({ kind: 'unknown' })
  })
})
