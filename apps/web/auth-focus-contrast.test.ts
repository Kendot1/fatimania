// @vitest-environment node

import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const css = readFileSync(new URL('./src/styles.css', import.meta.url), 'utf8')

function value(selector: string, property: string): string | undefined {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectors]) =>
      selectors.split(',').some((part) => part.trim() === selector),
    )
    .flatMap(([, , declarations]) =>
      declarations.split(';').flatMap((declaration) => {
        const [name, result] = declaration.split(':')
        return name.trim() === property && result ? [result.trim()] : []
      }),
    )
    .at(-1)
}

type Color = { channels: number[]; opacity: number }

function color(input: string): Color {
  const token = /^var\((--fatimania-[\w-]+)\)$/.exec(input)?.[1]
  const resolved = token
    ? css.match(new RegExp(`^\\s*${token}:\\s*([^;]+);`, 'm'))?.[1]
    : input
  const hex = /^#([\da-f]{6})$/i.exec(resolved ?? '')?.[1]
  if (hex)
    return {
      channels: [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)),
      opacity: 1,
    }
  const rgb = /^rgb\((\d+) (\d+) (\d+)(?: \/ (\d+)%)?\)$/.exec(resolved ?? '')
  if (rgb)
    return {
      channels: rgb.slice(1, 4).map(Number),
      opacity: rgb[4] ? Number(rgb[4]) / 100 : 1,
    }
  throw new Error(`Unsupported color declaration: ${input}`)
}

function luminance(channels: number[]): number {
  const [red, green, blue] = channels.map((channel) => {
    const srgb = channel / 255
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrast(color: Color, background: Color): number {
  const visible = color.channels.map(
    (channel, i) =>
      channel * color.opacity + background.channels[i] * (1 - color.opacity),
  )
  const a = luminance(visible)
  const b = luminance(background.channels)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

it.each([
  ['auth button', '.auth-button:focus-visible', '.auth-main'],
  ['auth link', '.auth-link:focus-visible', '.auth-main'],
  ['auth input', '.auth-field input:focus-visible', '.auth-main'],
  [
    'account password',
    ".account-field input:not([type='checkbox']):focus-visible",
    '.auth-main',
  ],
  ['desktop wordmark', '.auth-wordmark:focus-visible', '.auth-story'],
])(
  'gives the %s focus outline at least 3:1 contrast on its surface',
  (_name, control, surface) => {
    const ring = color(
      value(control, 'outline-color') ??
        value(control, 'outline')?.replace(/^\d+px solid /, '') ??
        '',
    )
    expect(
      contrast(ring, color(value(surface, 'background') ?? '')),
    ).toBeGreaterThanOrEqual(3)
  },
)

it('keeps small eligibility text readable at 4.5:1 on the auth surface', () => {
  const note = color(value('.auth-legal-note', 'color') ?? '')
  const paper = color(value('.auth-main', 'background') ?? '')
  expect(contrast(note, paper)).toBeGreaterThanOrEqual(4.5)
})

it.each([
  '.auth-field input',
  '.auth-field input:hover',
  ".account-field input:not([type='checkbox'])",
  ".account-field input:not([type='checkbox']):hover",
])('keeps the %s boundary at 3:1 contrast on the auth surface', (field) => {
  const border =
    value(field, 'border-color') ??
    value(field, 'border')?.replace(/^1px solid /, '') ??
    ''
  expect(
    contrast(color(border), color(value('.auth-main', 'background') ?? '')),
  ).toBeGreaterThanOrEqual(3)
})
