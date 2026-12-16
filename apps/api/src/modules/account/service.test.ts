import { describe, expect, it, vi } from 'vitest'
import { requestEmailChange } from './service.js'

describe('requestEmailChange', () => {
  it('requires correct current password and requests native confirmation', async () => {
    const provider = {
      verifyPassword: vi.fn(
        async () => ({ kind: 'verified', id: 'caller' }) as const,
      ),
      requestEmailChange: vi.fn(async () => 'accepted' as const),
    }
    await expect(
      requestEmailChange(
        {
          userId: 'caller',
          email: 'caller@example.test',
          currentPassword: 'long-password',
          newEmail: 'next@example.test',
        },
        provider,
      ),
    ).resolves.toBe('accepted')
    expect(provider.requestEmailChange).toHaveBeenCalledWith(
      'next@example.test',
    )
  })

  it('rejects mismatched account identity and does not request a change', async () => {
    const provider = {
      verifyPassword: async () => ({ kind: 'verified', id: 'other' }) as const,
      requestEmailChange: vi.fn(),
    }
    await expect(
      requestEmailChange(
        {
          userId: 'caller',
          email: 'caller@example.test',
          currentPassword: 'long-password',
          newEmail: 'next@example.test',
        },
        provider,
      ),
    ).resolves.toBe('reauthentication_failed')
    expect(provider.requestEmailChange).not.toHaveBeenCalled()
  })

  it('does not report success on a definite provider failure', async () => {
    const provider = {
      verifyPassword: async () => ({ kind: 'verified', id: 'caller' }) as const,
      requestEmailChange: async () => 'failed' as const,
    }
    await expect(
      requestEmailChange(
        {
          userId: 'caller',
          email: 'caller@example.test',
          currentPassword: 'long-password',
          newEmail: 'next@example.test',
        },
        provider,
      ),
    ).resolves.toBe('failed')
  })
})
