import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createApp } from '../../../api/src/app.ts'
import {
  createFixtureProvider,
  origin,
  publishableKey,
} from './auth-provider.mjs'

if (process.env.PLAYWRIGHT_TEST !== '1') throw new Error('Run via Playwright')
for (const name of Object.keys(process.env)) {
  if (name.startsWith('VITE_')) delete process.env[name]
}
process.env.VITE_SUPABASE_URL = origin
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = publishableKey

const apiRequire = createRequire(
  new URL('../../../api/package.json', import.meta.url),
)
const { getRequestListener } = apiRequire('@hono/node-server')
const webRoot = fileURLToPath(new URL('../../', import.meta.url))
const provider = createFixtureProvider()

const api = createApp({
  url: origin,
  publishableKey,
  // The real Account route uses this test transport, not a live provider or admin key.
  fetch: async (input, init) => {
    const request = new Request(input, init)
    const destination = new URL(request.url)
    if (
      destination.origin !== origin ||
      !destination.pathname.startsWith('/auth/v1/')
    )
      throw new Error('Unexpected fixture upstream destination')
    return provider.handle(request)
  },
})
const options = { hostname: '127.0.0.1:5179', overrideGlobalObjects: false }
const providerHttp = getRequestListener(provider.handle, options)
const apiHttp = getRequestListener(api.fetch, options)
const isolate = {
  name: 'fatimania-synthetic-auth-only',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.headers.host !== '127.0.0.1:5179') {
        res.writeHead(421)
        res.end()
        return
      }
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
      )
      const requestPath = new URL(req.url ?? '/', origin).pathname
      if (requestPath.startsWith('/api/')) return void apiHttp(req, res)
      if (
        requestPath.startsWith('/auth/v1/') ||
        requestPath.startsWith('/__qa/')
      )
        return void providerHttp(req, res)
      next()
    })
  },
}
const server = await createServer({
  configFile: false,
  root: webRoot,
  envDir: false,
  devtools: false,
  mode: 'test',
  logLevel: 'error',
  plugins: [isolate, react(), tailwindcss()],
  resolve: { alias: { '@': path.join(webRoot, 'src') } },
  server: { host: '127.0.0.1', port: 5179, strictPort: true, hmr: false },
})
await server.listen()
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    void server.close().then(() => process.exit(0))
  })
}
