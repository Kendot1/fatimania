import { describe, expect, it } from 'vitest'
import app from './app.js'

describe('API', () => {
  it('returns the health contract', async () => {
    const response = await app.request('/api/v1/health')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      status: 'ok',
      application: 'Fatimania',
      service: 'API',
    })
  })

  it('returns 404 for an unknown route', async () => {
    const response = await app.request('/api/v1/not-found')
    expect(response.status).toBe(404)
  })
})
