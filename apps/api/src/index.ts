import { serve } from '@hono/node-server'
import app from './app.js'

serve({
  fetch: app.fetch,
  port: 3000
}, (info) => {
  console.log(`Server is running on http://localhost:${info.port}`)
})
app.get("/api/v1/health", (c) => {
  return c.json({
    status: "ok",
    application: "Fatimania",
    service: "API",
  });
});