import { Hono } from 'hono'
import { z } from 'zod'
import { createBearerAuth } from './middleware/auth.js'
import type { AuthEnv, AuthOptions } from './middleware/auth.js'
import { createAccountRouter } from './modules/account/routes.js'

export function createApp(auth?: AuthOptions) {
  const app = new Hono<AuthEnv>()

  app.get('/', (c) => c.text('Hello Hono!'))
  app.get('/api/v1/health', (c) =>
    c.json({ status: 'ok', application: 'Fatimania', service: 'API' }),
  )

  app.get('/api/v1/account', async (c, next) => {
    c.header('Cache-Control', 'no-store')
    await next()
  })
  if (auth) {
    const bearer = createBearerAuth(auth)
    app.get('/api/v1/account', bearer, (c) => {
      if (Object.keys(c.req.query()).length > 0) {
        return c.json({ error: 'Unexpected query parameters' }, 400)
      }
      const { email } = c.var.auth.user
      if (!email) return c.json({ error: 'Account unavailable' }, 503)
      const emailConfirmed = z.iso
        .datetime({ offset: true })
        .safeParse(c.var.auth.user.email_confirmed_at).success
      return c.json({ email, emailConfirmed })
    })
  } else {
    app.get('/api/v1/account', (c) =>
      c.json({ error: 'Authentication unavailable' }, 503),
    )
  }
  app.route('/api/v1/account', createAccountRouter(auth))
  return app
}

export default createApp()
