import { defineConfig } from 'vitest/config'
import { resolve } from 'node:path'

export default defineConfig({
  test: {
    root: resolve(import.meta.dirname, '../..'),
    include: [
      process.env.AUTH_FEASIBILITY_DATA_API === '1'
        ? 'supabase/tests/auth-feasibility/{session,password,deletion,native-exceptions}.test.ts'
        : process.env.AUTH_FEASIBILITY_RECOVERY === '1'
          ? 'supabase/tests/auth-feasibility/recovery-revocation.test.ts'
          : 'supabase/tests/auth-feasibility/{closed-surfaces,actual-deletion}.test.ts',
    ],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 60000,
    hookTimeout: 60000,
  },
})
