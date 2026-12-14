import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Button } from './button'

it('exposes an accessible button and handles activation', () => {
  const onClick = vi.fn()
  render(<Button onClick={onClick}>Continue</Button>)
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(onClick).toHaveBeenCalledOnce()
})
