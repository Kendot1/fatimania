// @vitest-environment node
import { expect, it } from 'vitest'
import { validateBrowserBuildEnvironment } from './vite.config'

it.each(['development', 'staging', 'test'])(
  'protects browser keys in %s',
  (mode) => {
    const envKey = 'VITE_SUPABASE_PUBLISHABLE_KEY'
    const role = Buffer.from(JSON.stringify({ role: 'service_role' })).toString(
      'base64url',
    )
    for (const unsafeKey of [
      ['sb', 'secret', 'fixture'].join('_'),
      `header.${role}.fixture`,
    ]) {
      expect(() =>
        validateBrowserBuildEnvironment(mode, { [envKey]: unsafeKey }),
      ).toThrow(/Privileged Supabase credentials/i)
    }
    expect(() => validateBrowserBuildEnvironment(mode, {})).not.toThrow()
    expect(() =>
      validateBrowserBuildEnvironment(mode, {
        [envKey]: 'sb_publishable_synthetic_ci_key_1234567890',
      }),
    ).not.toThrow()
  },
)

it.each(['development', 'staging', 'test', 'production'])(
  'rejects recognizable privileged values regardless of browser variable name in %s',
  (mode) => {
    const base = {
      VITE_SUPABASE_URL: 'https://ci-placeholder.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY:
        'sb_publishable_synthetic_ci_key_1234567890',
    }
    const jwt = (role: string) =>
      `header.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.fixture`
    for (const value of [
      ['sb', 'secret', 'fixture'].join('_'),
      jwt('service_role'),
    ]) {
      for (const key of ['VITE_SUPABASE_ANON_KEY', 'VITE_ARBITRARY']) {
        expect(() =>
          validateBrowserBuildEnvironment(mode, { ...base, [key]: value }),
        ).toThrow(/Privileged Supabase credentials/i)
      }
      expect(() =>
        validateBrowserBuildEnvironment(mode, {
          ...base,
          SUPABASE_SERVICE_ROLE_KEY: value,
        }),
      ).not.toThrow()
    }
    for (const value of [jwt('anon'), 'harmless.dotted.text']) {
      expect(() =>
        validateBrowserBuildEnvironment(mode, {
          ...base,
          VITE_ARBITRARY: value,
        }),
      ).not.toThrow()
    }
    expect(() =>
      validateBrowserBuildEnvironment(mode, {
        ...base,
        VITE_SUPABASE_PUBLISHABLE_KEY: 'not-a-public-key',
      }),
    ).toThrow(/public Supabase publishable or anon key/i)
  },
)
