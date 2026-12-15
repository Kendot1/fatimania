import { describe, expect, it, vi } from 'vitest'
import { requestEmailChange } from './service.js'

describe('requestEmailChange', () => {
  it('requires correct current password and requests native confirmation', async () => {
    const provider = { verifyPassword: vi.fn(async () => ({ id: 'caller' })), requestEmailChange: vi.fn(async () => ({ error: null })) }
    await expect(requestEmailChange({ userId: 'caller', email: 'caller@example.test', currentPassword: 'long-password', newEmail: 'next@example.test' }, provider)).resolves.toEqual({ kind: 'pending' })
    expect(provider.requestEmailChange).toHaveBeenCalledWith('next@example.test')
  })

  it('rejects mismatched account identity and does not request a change', async () => {
    const provider = { verifyPassword: async () => ({ id: 'other' }), requestEmailChange: vi.fn() }
    await expect(requestEmailChange({ userId: 'caller', email: 'caller@example.test', currentPassword: 'long-password', newEmail: 'next@example.test' }, provider)).resolves.toEqual({ kind: 'reauthentication_failed' })
    expect(provider.requestEmailChange).not.toHaveBeenCalled()
  })

  it('returns generic pending response for delivery failures', async () => {
    const provider = { verifyPassword: async () => ({ id: 'caller' }), requestEmailChange: async () => ({ error: new Error('private') }) }
    await expect(requestEmailChange({ userId: 'caller', email: 'caller@example.test', currentPassword: 'long-password', newEmail: 'next@example.test' }, provider)).resolves.toEqual({ kind: 'failed' })
  })
})
