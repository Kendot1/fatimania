import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { containsPrivilegedBrowserEnv } from './src/auth-config.js'

const browserEnvKeys = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY']

export function validateBrowserBuildEnvironment(
  mode: string,
  env: Record<string, string | undefined>,
) {
  const configuredKeys = browserEnvKeys.filter((key) => env[key]?.trim())
  const privilegedVars = Object.entries(env).filter(([key]) =>
    key.startsWith('VITE_'),
  )
  if (
    containsPrivilegedBrowserEnv(
      privilegedVars.map(([key, value]) => `${key}=${value ?? ''}`).join('\n'),
    )
  ) {
    throw new Error(
      'Privileged Supabase credentials cannot be configured as browser variables.',
    )
  }
  if (
    mode === 'production' &&
    configuredKeys.length !== browserEnvKeys.length
  ) {
    throw new Error(
      'Production browser auth requires public Supabase URL and publishable key.',
    )
  }
  if (mode === 'production') {
    const url = env.VITE_SUPABASE_URL
    const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
    if (!/^https:\/\/[^\s/]+\.supabase\.co\/?$/.test(url ?? '')) {
      throw new Error(
        'Production browser auth URL must be a hosted Supabase HTTPS project URL.',
      )
    }
    let legacyAnon = false
    try {
      const segments = key?.split('.') ?? []
      const claims =
        segments.length === 3
          ? JSON.parse(Buffer.from(segments[1], 'base64url').toString('utf8'))
          : null
      legacyAnon = claims?.role === 'anon'
    } catch {
      // Malformed JWTs are not accepted as public anon keys.
    }
    if (!/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(key ?? '') && !legacyAnon) {
      throw new Error(
        'Production browser auth key must be a public Supabase publishable or anon key.',
      )
    }
  }
}

export default defineConfig(({ mode }) => {
  validateBrowserBuildEnvironment(mode, {
    ...process.env,
    ...loadEnv(mode, process.cwd(), ''),
  })

  return {
    plugins: [react(), tailwindcss()],

    devtools: {
      apply: 'serve',
    },

    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },

    server: {
      port: 5173,
      strictPort: true,

      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
      },
    },
  }
})
