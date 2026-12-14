import { expect, it } from 'vitest'

it('deliberately fails for isolated CI verification', () => {
  expect('controlled failure').toBe('success')
})
