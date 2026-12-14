import { Hono } from 'hono'

const app = new Hono()

app.get('/', (c) => {
  return c.text('Hello Hono!')
})

app.get('/api/v1/health', (c) => {
  return c.json({ status: 'ok', application: 'Fatimania', service: 'API' })
})

export default app
