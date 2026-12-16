import { serve } from '@hono/node-server'
import { createApp } from './app.js'

const url = process.env.SUPABASE_URL
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY
const app = createApp(
  url && publishableKey
    ? {
        url,
        publishableKey,
        serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      }
    : undefined,
)

serve(
  {
    fetch: app.fetch,
    port: 3000,
  },
  (info) => {
    console.log(`Server is running on http://localhost:${info.port}`)
  },
)
