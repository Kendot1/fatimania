import { serve } from '@hono/node-server'
import { createApp } from './app.js'

const url = process.env.SUPABASE_URL
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY
const app = createApp(
  url && publishableKey
    ? {
        url,
        publishableKey,
        serviceRoleKey:
          process.env.SUPABASE_SECRET_KEY ??
          process.env.SUPABASE_SERVICE_ROLE_KEY,
        emailChangeRedirectUrl:
          process.env.EMAIL_CHANGE_REDIRECT_URL ??
          'http://localhost:5173/auth/email-change',
      }
    : undefined,
)

serve(
  {
    fetch: app.fetch,
    port: Number(process.env.PORT) || 3000,
  },
  (info) => {
    console.log(`Server is running on http://localhost:${info.port}`)
  },
)
