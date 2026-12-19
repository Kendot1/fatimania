// @vitest-environment node

import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const css = readFileSync(new URL('./src/styles.css', import.meta.url), 'utf8')
const splitTracks =
  /^\.auth-shell \{[^}]*grid-template-columns:\s*([^;]+);/m.exec(css)?.[1] ??
  ''
const stacked =
  /@media\s*\(max-width:\s*(\d+)px\)\s*\{\s*\.auth-shell\s*\{\s*grid-template-columns:\s*1fr\s*;/.exec(
    css,
  )
const minimums = [
  ...splitTracks.matchAll(
    /minmax\(\s*(?:min\(\s*(\d+)px,\s*(\d+)%\s*\)|(\d+)px)\s*,/g,
  ),
]

it.each([
  [320, 0],
  [820, 0],
  [821, 0],
  [840, 0],
  [849, 0],
  [850, 17],
  [851, 0],
  [851, 17],
  [867, 17],
  [867, 30],
  [880, 17],
  [880, 30],
  [881, 30],
  [1440, 0],
  [1440, 17],
])(
  'fits the %ipx viewport while reserving %ipx for a scrollbar',
  (viewport, scrollbar) => {
    expect(minimums).toHaveLength(2)
    expect(stacked).toBeTruthy()
    const available = viewport - scrollbar
    const splitMinimum = minimums.reduce((sum, [, pixels, percent, fixed]) => {
      const trackMinimum = percent
        ? Math.min(Number(pixels), (available * Number(percent)) / 100)
        : Number(fixed)
      return sum + trackMinimum
    }, 0)
    // The media query sees the viewport; grid tracks see its available area.
    const layoutMinimum = viewport <= Number(stacked?.[1]) ? 0 : splitMinimum
    expect(layoutMinimum).toBeLessThanOrEqual(available)
  },
)
