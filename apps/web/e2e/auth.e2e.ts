import { expect, test as base } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

const origin = 'http://127.0.0.1:5179'
const registrationAddress = 'fatimania-e2e-register@example.test'
const recoveryAddress = 'fatimania-e2e-recover@example.test'
const initialPassword = 'synthetic-recovery-before-2026'
const replacementPassword = 'synthetic-recovery-after-2026'
const mobile = { width: 320, height: 900 }
const desktop = { width: 1440, height: 900 }

const test = base.extend<{ localOnly: void }>({
  localOnly: [
    async ({ context, request }, use) => {
      let blocked = 0
      await context.route('**/*', async (route) => {
        if (new URL(route.request().url()).origin === origin) {
          await route.continue()
        } else {
          blocked++
          await route.abort('blockedbyclient')
        }
      })
      const reset = await request.post('/__qa/reset')
      expect(reset.ok()).toBe(true)
      await use(undefined)
      expect(blocked, 'Requests outside the synthetic loopback app').toBe(0)
    },
    { auto: true },
  ],
})

async function metrics(page: Page) {
  return page.evaluate(() => {
    const grid = document.querySelector('.auth-shell')
    if (!(grid instanceof HTMLElement)) throw new Error('Auth shell missing')
    return {
      viewport: window.innerWidth,
      client: document.documentElement.clientWidth,
      documentWidth: document.documentElement.scrollWidth,
      shell: grid.clientWidth,
      shellContent: grid.scrollWidth,
    }
  })
}

async function expectNoOverflow(page: Page) {
  const size = await metrics(page)
  expect(
    size.documentWidth,
    'whole document fits its client width',
  ).toBeLessThanOrEqual(size.client)
  expect(
    size.shellContent,
    'auth grid fits its available content width',
  ).toBeLessThanOrEqual(size.shell)
  return size
}

const sizes = [
  { width: 320, gutter: 0 },
  { width: 821, gutter: 0 },
  { width: 850, gutter: 17 },
  { width: 851, gutter: 17 },
  { width: 867, gutter: 30 },
  { width: 1440, gutter: 0 },
]

for (const { width, gutter } of sizes) {
  test(
    'sign-in renders without horizontal overflow at ' + width + ' CSS px',
    async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/sign-in')
      await expect(
        page.getByRole('heading', { name: 'Sign in to Fatimania' }),
      ).toBeVisible()
      let reservation = 'none'
      if (gutter) {
        await page.addStyleTag({
          content:
            'html { overflow-y: scroll; scrollbar-gutter: stable; }' +
            'html::-webkit-scrollbar { width: ' +
            gutter +
            'px; }',
        })
        const observed = await metrics(page)
        if (observed.viewport - observed.client === gutter) {
          reservation = 'classic-root-gutter'
          info.annotations.push({
            type: 'scrollbar',
            description: 'Measured ' + gutter + 'px classic root gutter',
          })
        } else {
          reservation = 'test-only-reduced-content-width'
          // Overlay implementations can ignore the gutter. Still render at the
          // same viewport/media width with less real space available to the grid.
          info.annotations.push({
            type: 'scrollbar',
            description:
              'Overlay engine: reserved ' + gutter + 'px in test-only body CSS',
          })
          await page.addStyleTag({
            content:
              'html { overflow-y: auto; scrollbar-gutter: auto; }' +
              'body { width: calc(100vw - ' +
              gutter +
              'px); }',
          })
        }
        expect((await metrics(page)).shell).toBe(width - gutter)
      }
      const measured = await expectNoOverflow(page)
      expect(measured.viewport).toBe(width)
      console.log('Auth layout CSS pixels:', {
        ...measured,
        gutter,
        reservation,
      })
      const story = page.getByRole('complementary', { name: 'About Fatimania' })
      if (width <= 850) await expect(story).toBeHidden()
      else await expect(story).toBeVisible()
    },
  )
}

function rgb(value: string) {
  const values = value.match(/[\d.]+/g)?.map(Number)
  if (!value.startsWith('rgb') || !values || values.length < 3)
    throw new Error('Unexpected computed color format')
  return values
}

function luminance(channels: number[]) {
  const weights = [0.2126, 0.7152, 0.0722]
  return channels.slice(0, 3).reduce((sum, channel, i) => {
    const s = channel / 255
    const linear = s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    return sum + weights[i] * linear
  }, 0)
}

function contrast(foreground: string, background: string) {
  const fg = rgb(foreground)
  const bg = rgb(background)
  const opacity = fg[3] ?? 1
  const visible = bg.map(
    (channel, i) => fg[i] * opacity + channel * (1 - opacity),
  )
  const a = luminance(visible)
  const b = luminance(bg)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

async function expectVisibleFocus(control: Locator, surface: Locator) {
  await expect(control).toBeFocused()
  const ring = await control.evaluate((element) => {
    const computed = getComputedStyle(element)
    return {
      drawn: computed.outlineStyle !== 'none',
      color: computed.outlineColor,
      width: parseFloat(computed.outlineWidth),
      keyboard: element.matches(':focus-visible'),
    }
  })
  const background = await surface.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  )
  expect(ring.keyboard).toBe(true)
  expect(ring.drawn).toBe(true)
  expect(ring.width).toBeGreaterThanOrEqual(2)
  expect(contrast(ring.color, background)).toBeGreaterThanOrEqual(3)
}

for (const viewport of [mobile, desktop]) {
  test(
    'real keyboard and visible focus at ' + viewport.width + ' CSS px',
    async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto('/sign-in')
      const main = page.getByRole('main')
      const heading = main.getByRole('heading', {
        name: 'Sign in to Fatimania',
      })
      await expect(heading).toBeVisible()
      const skip = page.getByRole('link', { name: 'Skip to main content' })
      await page.keyboard.press('Tab')
      await expect(skip).toBeFocused()
      if (viewport.width === desktop.width) {
        await page.keyboard.press('Tab')
        await expectVisibleFocus(
          page.getByRole('link', { name: 'Fatimania home' }),
          page.getByRole('complementary', { name: 'About Fatimania' }),
        )
        await page.keyboard.press('Shift+Tab')
        await expect(skip).toBeFocused()
      }
      await page.keyboard.press('Enter')
      await expect(main).toBeFocused()
      await page.keyboard.press('Tab')
      await expectVisibleFocus(main.getByLabel('Email'), main)
      await page.keyboard.press('Tab')
      await expectVisibleFocus(main.getByLabel('Password'), main)
      await page.keyboard.press('Tab')
      const primary = main.getByRole('button', { name: 'Sign in', exact: true })
      await expectVisibleFocus(primary, main)
      await page.keyboard.press('Tab')
      await expectVisibleFocus(
        main.getByRole('link', { name: 'Create account' }),
        main,
      )
      await page.keyboard.press('Shift+Tab')
      await expect(primary).toBeFocused()

      // The resend control follows the two navigation links. Invalid input
      // should return keyboard users directly to the field they must correct.
      await page.keyboard.press('Tab')
      await page.keyboard.press('Tab')
      await page.keyboard.press('Tab')
      await expectVisibleFocus(
        main.getByRole('button', { name: 'Resend confirmation' }),
        main,
      )
      await page.keyboard.press('Enter')
      const email = main.getByLabel('Email')
      await expectVisibleFocus(email, main)
      await expect(email).toHaveAccessibleDescription(
        'Enter a valid email address first.',
      )
    },
  )
}

test('confirmation resend respects the Email field without requiring a password', async ({
  page,
}) => {
  const sent: string[] = []
  await page.route(
    (url) => url.origin === origin && url.pathname === '/auth/v1/resend',
    async (route) => {
      sent.push(route.request().postDataJSON().email)
      await route.fulfill({ json: {} })
    },
  )
  await page.goto('/sign-in')
  const email = page.getByLabel('Email')
  const resend = page.getByRole('button', { name: 'Resend confirmation' })
  const notice = page.getByRole('alert')

  await email.fill('reader@school..test')
  expect(await email.evaluate((node) => node.matches(':invalid'))).toBe(true)
  await resend.press('Enter')
  await expect(notice).toBeVisible()
  expect(sent).toEqual([])
  await expect(email).toHaveAccessibleDescription(
    'Enter a valid email address first.',
  )
  await expect(email).toBeFocused()

  await email.fill('reader@school')
  expect(await email.evaluate((node) => node.matches(':valid'))).toBe(true)
  await resend.press('Enter')
  await expect(notice).toContainText('If confirmation is needed')
  expect(sent).toEqual(['reader@school'])
})

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page
    .getByRole('button', { name: 'Sign in', exact: true })
    .press('Enter')
}

test('registration keeps the submitted fields fixed during a pending request on mobile', async ({
  page,
  request,
}) => {
  await page.setViewportSize(mobile)
  let releaseSignup!: () => void
  const delaySignup = new Promise<void>((resolve) => {
    releaseSignup = resolve
  })
  await page.route(
    (url) => url.origin === origin && url.pathname === '/auth/v1/signup',
    async (route) => {
      if (route.request().method() === 'POST') await delaySignup
      await route.fallback()
    },
  )

  await page.goto('/register')
  const email = page.getByLabel('Email')
  const password = page.getByLabel('Password')
  const submittedPassword = 'synthetic-pending-password-2026'
  await email.fill(registrationAddress)
  await password.fill(submittedPassword)
  try {
    await page.getByRole('button', { name: 'Create account' }).press('Enter')
    await expect(
      page.getByRole('button', { name: 'Submitting registration…' }),
    ).toBeDisabled()
    await expect(page.locator('[aria-live="polite"]')).toHaveText(
      'Submitting registration…',
    )
    await expect(email).not.toBeEditable()
    await expect(password).not.toBeEditable()
    await email.focus()
    await page.keyboard.press('End')
    await page.keyboard.type('x')
    await password.focus()
    await page.keyboard.press('End')
    await page.keyboard.type('x')
    await expect(email).toHaveValue(registrationAddress)
    await expect(password).toHaveValue(submittedPassword)
    await expectNoOverflow(page)
  } finally {
    releaseSignup()
  }

  await expect(page.getByRole('status')).toContainText(
    'a confirmation message may be sent',
  )
  await expect(email).toBeEditable()
  await expect(password).toBeEditable()
  await expect(password).toHaveValue('')
  expect(await (await request.get('/__qa/counts')).json()).toMatchObject({
    signup: 1,
  })
})

for (const { viewport, address, receipt } of [
  {
    viewport: mobile,
    address: registrationAddress,
    receipt: /^If registration can proceed/,
  },
  {
    viewport: desktop,
    address: 'refused-signup@example.test',
    receipt: /^We.+confirm the request/,
  },
]) {
  test(
    'clears the previous registration outcome on email edit at ' +
      viewport.width +
      ' CSS px',
    async ({ page, request }) => {
      await page.setViewportSize(viewport)
      await page.goto('/register')
      const email = page.getByLabel('Email')
      await email.fill(address)
      await page.getByLabel('Password').fill('synthetic-receipt-test')
      await page.getByRole('button', { name: 'Create account' }).press('Enter')
      const status = page.getByRole('status')
      await expect(status).toHaveText(receipt)
      await email.focus()
      await email.press('End')
      await email.press('x')
      await expect(email).toHaveValue(address + 'x')
      await expect(status).toHaveCount(0)
      await email.press('Backspace')
      await expect(email).toHaveValue(address)
      await expect(status).toHaveCount(0)
      await expectNoOverflow(page)
      expect(await (await request.get('/__qa/counts')).json()).toMatchObject({
        signup: 1,
      })
    },
  )
}

test('registration feedback, synthetic confirmation, then protected Account and keyboard sign-out', async ({
  page,
  request,
}) => {
  await page.setViewportSize(mobile)
  await page.goto('/account')
  await expect(page).toHaveURL(origin + '/sign-in')
  await expect(page).toHaveTitle('Sign in | Fatimania')
  expect((await request.get('/api/v1/account')).status()).toBe(401)
  await page.getByRole('link', { name: 'Create account' }).click()
  await expect(
    page.getByRole('heading', { name: 'Join your community' }),
  ).toBeVisible()
  await page.getByLabel('Email').fill(registrationAddress)
  const password = page.getByLabel('Password')
  const tooShort = 's'.repeat(10) + String.fromCodePoint(0x1f331)
  await password.fill(tooShort)
  await page.getByRole('button', { name: 'Create account' }).press('Enter')
  const error = page.getByRole('status')
  await expect(error).toHaveText('Password must be at least 12 characters.')
  await expect(password).toHaveAttribute('aria-invalid', 'true')
  await expect(password).toHaveAccessibleDescription(
    /Password must be at least 12 characters/,
  )
  const feedback = await error.evaluate((element) => {
    const css = getComputedStyle(element)
    return {
      text: css.color,
      surface: css.backgroundColor,
      error: element.classList.contains('auth-message-error'),
    }
  })
  expect(feedback.error).toBe(true)
  expect(contrast(feedback.text, feedback.surface)).toBeGreaterThanOrEqual(4.5)
  expect(await (await request.get('/__qa/counts')).json()).toMatchObject({
    signup: 0,
  })
  await expectNoOverflow(page)

  // Editing an unrelated field must not dismiss an unresolved password error.
  const email = page.getByLabel('Email')
  await email.fill('corrected-register@example.test')
  await expect(error).toHaveText('Password must be at least 12 characters.')
  await expect(password).toHaveAccessibleDescription(
    /Password must be at least 12 characters/,
  )
  await email.fill(registrationAddress)

  const valid = tooShort + 's'
  await password.fill(valid)
  await expect(password).not.toHaveAttribute('aria-invalid', 'true')
  await page.getByRole('button', { name: 'Create account' }).press('Enter')
  await expect(page.getByRole('status')).toContainText(
    'a confirmation message may be sent',
  )
  expect(await (await request.get('/__qa/counts')).json()).toMatchObject({
    signup: 1,
  })

  await page.goto('/__qa/open-mail/signup')
  await expect(page).toHaveURL(origin + '/auth/confirm')
  await expectNoOverflow(page)
  await page.getByRole('button', { name: 'Continue to sign in' }).press('Enter')
  await expect(page.getByRole('status')).toHaveText(
    'Email confirmed. You can now sign in.',
  )
  await page.getByRole('link', { name: 'Sign in', exact: true }).click()
  await signIn(page, registrationAddress, valid)

  let attemptedDelete = 0
  page.on('request', (call) => {
    if (
      call.method() === 'DELETE' &&
      new URL(call.url()).pathname === '/api/v1/account'
    )
      attemptedDelete++
  })
  await expect(page).toHaveURL(origin + '/account')
  await expect(page).toHaveTitle('Your account | Fatimania')
  for (const viewport of [mobile, desktop]) {
    await page.setViewportSize(viewport)
    // Return to a fresh page on desktop: the skip link added a fragment on mobile.
    if (viewport.width === mobile.width) await page.reload()
    else await page.goto('/account')
    await expect(page).toHaveURL(origin + '/account')
    const main = page.getByRole('main')
    await expect(
      main.getByRole('heading', { name: 'Your account' }),
    ).toBeVisible()
    await expect(
      main.getByText('Email: ' + registrationAddress, { exact: true }),
    ).toBeVisible()
    await expect(
      main.getByText('Email confirmation: Confirmed', { exact: true }),
    ).toBeVisible()
    await expectNoOverflow(page)

    await page.keyboard.press('Tab')
    await expect(
      page.getByRole('link', { name: 'Skip to main content' }),
    ).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(main).toBeFocused()
    await page.keyboard.press('Tab')
    const signOut = main.getByRole('button', { name: 'Sign out' })
    await expectVisibleFocus(signOut, main)
    await page.keyboard.press('Tab')
    await expectVisibleFocus(main.getByLabel('Current password'), main)
    await page.keyboard.press('Tab')
    const confirmation = main.getByRole('checkbox')
    await expect(confirmation).toBeFocused()
    const deletion = main.getByRole('button', { name: 'Delete my account' })
    await expect(deletion).toBeDisabled()
    await page.keyboard.press('Space')
    await expect(confirmation).toBeChecked()
    await expect(deletion).toBeEnabled()
    await page.keyboard.press('Space')
    await expect(deletion).toBeDisabled()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    await expect(signOut).toBeFocused()
  }

  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(origin + '/sign-in')
  await expect(page.getByText(registrationAddress)).toHaveCount(0)
  await page.goto('/account')
  await expect(page).toHaveURL(origin + '/sign-in')
  expect(attemptedDelete).toBe(0)
  expect(await (await request.get('/__qa/counts')).json()).toMatchObject({
    exchange: 1,
    logout: 2, // email-confirmation session and normal local sign-out
  })
})

for (const viewport of [mobile, desktop]) {
  test(
    'keyboard retry recovers Account details after a failed read at ' +
      viewport.width +
      ' CSS px',
    async ({ page }) => {
      await page.setViewportSize(viewport)
      const methods: string[] = []
      let failReads = true
      await page.route(origin + '/api/v1/account', async (route) => {
        const method = route.request().method()
        methods.push(method)
        if (method !== 'GET') return route.abort('blockedbyclient')
        if (failReads) {
          return route.fulfill({
            status: 503,
            json: { error: 'Authentication unavailable' },
          })
        }
        return route.fallback()
      })

      await page.goto('/sign-in')
      await signIn(page, recoveryAddress, initialPassword)
      await expect(page).toHaveURL(origin + '/account')
      const main = page.getByRole('main')
      await expect(main.getByRole('alert')).toContainText(
        'couldn’t load your account',
      )
      const retry = main.getByRole('button', { name: 'Retry account details' })
      await expect(retry).toBeVisible()
      await expectNoOverflow(page)

      await page.getByRole('link', { name: 'Skip to main content' }).focus()
      await page.keyboard.press('Enter')
      await expect(main).toBeFocused()
      await page.keyboard.press('Tab')
      await expectVisibleFocus(retry, main)
      // StrictMode can run the initial read twice; the retry itself must add only one.
      const initialReads = methods.length
      expect(initialReads).toBeGreaterThan(0)
      failReads = false
      await page.keyboard.press('Enter')

      const details = main.getByRole('region', { name: 'Account details' })
      await expect(
        details.getByText('Email: ' + recoveryAddress, { exact: true }),
      ).toBeVisible()
      await expect(
        details.getByRole('heading', { name: 'Account details' }),
      ).toBeFocused()
      await expect(main.getByRole('alert')).toHaveCount(0)
      await expectNoOverflow(page)
      expect(methods).toEqual(Array(initialReads + 1).fill('GET'))
    },
  )
}

for (const viewport of [mobile, desktop]) {
  test(
    'a denied Account session offers keyboard sign-out at ' +
      viewport.width +
      ' CSS px',
    async ({ page, request }) => {
      await page.setViewportSize(viewport)
      const logoutScopes: Array<string | null> = []
      page.on('request', (call) => {
        const url = new URL(call.url())
        if (url.origin === origin && url.pathname === '/auth/v1/logout')
          logoutScopes.push(url.searchParams.get('scope'))
      })

      await page.goto('/sign-in')
      await signIn(page, recoveryAddress, initialPassword)
      const main = page.getByRole('main')
      const accountEmail = main.getByText('Email: ' + recoveryAddress, {
        exact: true,
      })
      await expect(accountEmail).toBeVisible()

      // End the session in the loopback fixture only, leaving the browser’s
      // local session intact so the real Hono Account read must deny it.
      expect((await request.post('/__qa/reset')).ok()).toBe(true)
      await Promise.all([
        page.waitForResponse(
          (response) =>
            response.url() === origin + '/api/v1/account' &&
            response.request().method() === 'GET' &&
            response.status() === 401,
        ),
        page.reload(),
      ])
      await expect(main.getByRole('alert')).toHaveText(
        'This session can’t access your account. Sign out, then sign in again.',
      )
      await expect(accountEmail).toHaveCount(0)
      await expect(
        main.getByRole('button', { name: 'Retry account details' }),
      ).toHaveCount(0)
      await expect(page).toHaveURL(origin + '/account')
      await expectNoOverflow(page)
      expect(logoutScopes).toEqual([])

      await page.getByRole('link', { name: 'Skip to main content' }).focus()
      await page.keyboard.press('Enter')
      await expect(main).toBeFocused()
      await page.keyboard.press('Tab')
      await expectVisibleFocus(
        main.getByRole('button', { name: 'Sign out' }),
        main,
      )
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(origin + '/sign-in')
      await expect.poll(() => logoutScopes).toEqual(['local'])

      await signIn(page, recoveryAddress, initialPassword)
      await expect(accountEmail).toBeVisible()
      await expect(main.getByRole('alert')).toHaveCount(0)
    },
  )
}

for (const viewport of [mobile, desktop]) {
  test(
    'keyboard recovery from a missing reset link at ' +
      viewport.width +
      ' CSS px',
    async ({ page, request }) => {
      await page.setViewportSize(viewport)
      const main = page.getByRole('main')
      const skip = page.getByRole('link', { name: 'Skip to main content' })
      const skipToMain = async () => {
        await page.keyboard.press('Tab')
        await expect(skip).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(main).toBeFocused()
      }

      await page.goto('/reset-password')
      await expect(main.getByRole('alert')).toContainText(
        'Request a new recovery link',
      )
      await expectNoOverflow(page)
      await skipToMain()
      await page.keyboard.press('Tab')
      await expectVisibleFocus(
        main.getByRole('link', { name: 'Sign in', exact: true }),
        main,
      )
      await page.keyboard.press('Tab')
      await expectVisibleFocus(
        main.getByRole('link', { name: 'Request a new recovery link' }),
        main,
      )
      await page.keyboard.press('Enter')

      await expect(page).toHaveURL(origin + '/forgot-password')
      await expect(
        main.getByRole('heading', { name: 'Recover your password' }),
      ).toBeVisible()
      await expectNoOverflow(page)
      await skipToMain()
      await page.keyboard.press('Tab')
      await expectVisibleFocus(main.getByLabel('Email'), main)
      await page.keyboard.type(recoveryAddress)
      await page.keyboard.press('Tab')
      await expectVisibleFocus(
        main.getByRole('button', { name: 'Request recovery' }),
        main,
      )
      await page.keyboard.press('Enter')
      await expect(main.getByRole('status')).toContainText(
        'a message may be sent',
      )
      await expectNoOverflow(page)
      expect(await (await request.get('/__qa/counts')).json()).toMatchObject({
        recovery: 1,
        exchange: 0,
        update: 0,
      })
    },
  )
}

test('ordinary recovery changes only the synthetic account password', async ({
  page,
  request,
}) => {
  await page.setViewportSize(desktop)
  let pkceExchanges = 0
  const jwksResponses: number[] = []
  const passwordUpdates: Array<{
    fields: string[]
    usesNullPkceMetadata: boolean
    sendsReplacementPassword: boolean
  } | null> = []
  page.on('request', (call) => {
    const url = new URL(call.url())
    if (url.origin !== origin) return
    if (
      call.method() === 'POST' &&
      url.pathname === '/auth/v1/token' &&
      url.searchParams.get('grant_type') === 'pkce'
    )
      pkceExchanges++
    if (call.method() === 'PUT' && url.pathname === '/auth/v1/user') {
      let parsed: unknown
      try {
        parsed = call.postDataJSON()
      } catch {
        passwordUpdates.push(null)
        return
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        passwordUpdates.push(null)
        return
      }
      const body = parsed as Record<string, unknown>
      // Report only field names and booleans, not any request values.
      passwordUpdates.push({
        fields: Object.keys(body).sort(),
        usesNullPkceMetadata:
          body.code_challenge === null && body.code_challenge_method === null,
        sendsReplacementPassword: body.password === replacementPassword,
      })
    }
  })
  page.on('response', (response) => {
    if (
      response.url() === origin + '/auth/v1/.well-known/jwks.json' &&
      response.request().method() === 'GET'
    )
      jwksResponses.push(response.status())
  })
  const passwordInputs = page.locator('input[type="password"]')
  const setPassword = page.getByRole('button', {
    name: 'Set new password',
    exact: true,
  })

  await page.goto('/reset-password')
  await expect(page.getByRole('alert')).toContainText(
    'Request a new recovery link',
  )
  await expect(passwordInputs).toHaveCount(0)
  await expect(setPassword).toHaveCount(0)
  expect(await (await request.get('/__qa/counts')).json()).toMatchObject({
    recovery: 0,
    exchange: 0,
    update: 0,
  })
  expect(pkceExchanges).toBe(0)
  expect(passwordUpdates).toHaveLength(0)
  await page.getByRole('link', { name: 'Request a new recovery link' }).click()
  await page.getByLabel('Email').fill(recoveryAddress)
  await page.getByRole('button', { name: 'Request recovery' }).press('Enter')
  await expect(page.getByRole('status')).toContainText('a message may be sent')
  // Observe the direct fake verification request, not an intercepted redirect.
  const fakeVerify = origin + '/__qa/open-mail/recovery'
  const [firstHop] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url() === fakeVerify && response.request().method() === 'GET',
    ),
    page.goto(fakeVerify),
  ])
  expect(firstHop.status()).toBe(302)
  const callback = URL.parse(
    (await firstHop.headerValue('location')) ?? '',
    origin,
  )
  expect({
    isLocalReset:
      callback?.origin === origin && callback.pathname === '/reset-password',
    codes: callback?.searchParams.getAll('code').length,
    flowIds: callback?.searchParams.getAll('sb_flow_id').length,
  }).toEqual({ isLocalReset: true, codes: 1, flowIds: 1 })
  // Require a clean address before any password can be entered.
  await expect(page).toHaveURL(origin + '/reset-password')
  await expectNoOverflow(page)
  // A containing section is labelled "Choose a new password"; fill only the
  // exactly labelled password input, not a similarly named region.
  const replacement = passwordInputs.and(
    page.getByLabel('New password', { exact: true }),
  )
  await expect(replacement).toHaveCount(1)
  await replacement.fill('elevenchars')
  await setPassword.press('Enter')
  await expect(page.getByRole('alert')).toContainText(
    'Enter at least 12 characters',
  )
  await expect(replacement).toHaveAccessibleDescription(
    /Enter at least 12 characters/,
  )
  expect(pkceExchanges).toBe(0)
  expect(passwordUpdates).toHaveLength(0)
  expect(await (await request.get('/__qa/counts')).json()).toMatchObject({
    recovery: 1,
    exchange: 0,
    update: 0,
  })

  await replacement.fill(replacementPassword)
  await setPassword.press('Enter')
  await expect(page.getByRole('status')).toHaveText(
    'Password changed. Sign in with your new password.',
  )
  expect(await (await request.get('/__qa/counts')).json()).toMatchObject({
    recovery: 1,
    exchange: 1,
    update: 1,
    logout: 1,
  })
  expect(pkceExchanges).toBe(1)
  expect(jwksResponses).toEqual([200])
  expect(passwordUpdates).toEqual([
    {
      fields: ['code_challenge', 'code_challenge_method', 'password'],
      usesNullPkceMetadata: true,
      sendsReplacementPassword: true,
    },
  ])
  await page.getByRole('link', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(origin + '/sign-in')

  // The consumed callback must not regain a recovery session or change the
  // password a second time. Reopen the exact first-hop fixture URL, never a
  // fabricated code, after the genuine SDK exchange and local logout.
  if (!callback) throw new Error('Synthetic recovery callback did not parse')
  await page.goto(callback.href)
  await expect(page).toHaveURL(origin + '/reset-password')
  await expect(replacement).toHaveCount(1)
  await replacement.fill(initialPassword)
  await setPassword.press('Enter')
  await expect(page.getByRole('alert')).toContainText(
    'We couldn’t verify this link. Request a new recovery link.',
  )
  await expect(passwordInputs).toHaveCount(0)
  await expect(setPassword).toHaveCount(0)
  await expect(
    page.getByRole('link', { name: 'Request a new recovery link' }),
  ).toHaveAttribute('href', '/forgot-password')
  await expect(
    page.getByText('Password changed.', { exact: false }),
  ).toHaveCount(0)
  expect(passwordUpdates).toHaveLength(1)
  expect(await (await request.get('/__qa/counts')).json()).toMatchObject({
    recovery: 1,
    update: 1,
    logout: 1,
  })

  // A discarded/invalid callback must not authenticate the ordinary browser.
  await page.goto('/account')
  await expect(page).toHaveURL(origin + '/sign-in')
  await signIn(page, recoveryAddress, initialPassword)
  await expect(page.getByRole('alert')).toContainText('Unable to sign in')
  await signIn(page, recoveryAddress, replacementPassword)
  await expect(
    page.getByText('Email: ' + recoveryAddress, { exact: true }),
  ).toBeVisible()
})

for (const viewport of [mobile, desktop]) {
  test(
    'canceling a prepared deletion sends no request at ' +
      viewport.width +
      ' CSS px',
    async ({ page }) => {
      await page.setViewportSize(viewport)
      let deletionRequests = 0
      await page.route(origin + '/api/v1/account', async (route) => {
        if (route.request().method() !== 'DELETE') return route.fallback()
        deletionRequests++
        return route.abort('blockedbyclient')
      })
      await page.goto('/sign-in')
      await signIn(page, recoveryAddress, initialPassword)
      const main = page.getByRole('main')
      const account = main.getByText('Email: ' + recoveryAddress, {
        exact: true,
      })
      await expect(account).toBeVisible()
      const password = main.getByLabel('Current password')
      const consent = main.getByRole('checkbox')
      const submit = main.getByRole('button', { name: 'Delete my account' })
      const cancel = main.getByRole('button', { name: 'Cancel deletion' })
      await password.fill('example-draft-only')
      await consent.check()
      await expect(submit).toBeEnabled()
      await expect(cancel).toBeEnabled()
      await cancel.focus()
      await cancel.press('Enter')

      await expect(password).toHaveValue('')
      await expect(consent).not.toBeChecked()
      await expect(submit).toBeDisabled()
      await expect(
        main.getByRole('heading', { name: 'Delete account' }),
      ).toBeFocused()
      const notice = main
        .getByRole('status')
        .filter({ hasText: 'Deletion form cleared.' })
      await expect(notice).toContainText('No new deletion request was sent.')
      await expect(account).toBeVisible()
      await expect(page).toHaveURL(origin + '/account')
      await expectNoOverflow(page)
      await password.fill('new-example-draft')
      await expect(notice).toHaveCount(0)
      expect(deletionRequests).toBe(0)
    },
  )
}

for (const denial of ['Unauthorized', 'Reauthentication failed'] as const) {
  test(
    'Account action explains a synthetic 401: ' + denial,
    async ({ page }) => {
      let attempts = 0
      let signOuts = 0
      page.on('request', (request) => {
        const url = new URL(request.url())
        if (url.origin === origin && url.pathname === '/auth/v1/logout')
          signOuts++
      })
      await page.route(origin + '/api/v1/account', async (route) => {
        if (route.request().method() !== 'DELETE') return route.fallback()
        attempts++
        // Deny in this browser fixture. Never forward a deletion or test a real account.
        await route.fulfill({
          status: 401,
          headers: { 'Cache-Control': 'no-store' },
          json: { error: denial },
        })
      })

      await page.goto('/sign-in')
      await signIn(page, recoveryAddress, initialPassword)
      const main = page.getByRole('main')
      const email = main.getByText('Email: ' + recoveryAddress, { exact: true })
      await expect(email).toBeVisible()
      const password = main.getByLabel('Current password')
      await password.fill('fixture-form-input')
      await main.getByRole('checkbox').check()
      await main
        .getByRole('button', { name: 'Delete my account' })
        .press('Enter')

      const alert = main.getByRole('alert')
      if (denial === 'Unauthorized') {
        // The original Account read succeeded. A later denied write needs
        // sign-in guidance, not the ordinary wrong-password/retry advice.
        await expect(alert).toContainText(/sign in/i)
        await expect(
          main.getByRole('button', { name: 'Sign out' }),
        ).toBeVisible()
      } else {
        // A rejected password check must not be mistaken for a lost session.
        await expect(alert).toContainText(/check your details|password/i)
        await expect(alert).not.toContainText(/sign (?:in|out)/i)
        await expect(email).toBeVisible()
      }
      await expect(page).toHaveURL(origin + '/account')
      await expect(password).toHaveValue('')
      await expect(
        page.getByText(
          /account deletion confirmed|account (?:was|has been) (?:permanently )?deleted/i,
        ),
      ).toHaveCount(0)
      expect(attempts).toBe(1)
      expect(signOuts).toBe(0)
    },
  )
}

// F002: verify the pending and unknown disposition in the isolated browser.
// This is an intercepted synthetic response, never an actual account deletion.
function unknownDeletionSignal() {
  let release!: () => void
  const promise = new Promise<void>((resolve) => {
    release = resolve
  })
  let released = false
  return {
    promise,
    release() {
      if (released) return
      released = true
      release()
    },
  }
}

async function withinUnknownDeletionDeadline<T>(
  operation: Promise<T>,
  deadline: number,
  failure: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    if (deadline <= performance.now())
      return await Promise.race([Promise.reject(new Error(failure)), operation])
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(failure)),
          Math.max(0, deadline - performance.now()),
        )
      }),
    ])
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

function syntheticUnknownDeletionGuard(context: ReturnType<Page['context']>) {
  const releaseGate = unknownDeletionSignal()
  const inFlight = new Set<Promise<void>>()
  const counts = {
    entered: 0,
    completed: 0,
    handlerErrors: 0,
    deleteAttempts: 0,
    eligibleDeletes: 0,
    unexpectedDeletes: 0,
    additionalDeletes: 0,
    fulfilledDeletes: 0,
    abortedDeletes: 0,
    logoutRequests: 0,
    offOriginRequests: 0,
  }

  return {
    // Later context-level route takes priority over the auto fixture's
    // context route. This also covers a new page's first request. No page
    // route, APIRequestContext or extra page is installed by these tests.
    install: () =>
      context.route('**/*', async (route) => {
        const completion = unknownDeletionSignal()
        counts.entered++
        inFlight.add(completion.promise)
        try {
          const request = route.request()
          const method = request.method()
          const requestUrl = request.url()
          const isDelete = method === 'DELETE'
          if (isDelete) counts.deleteAttempts++
          const url = new URL(requestUrl)
          if (url.origin !== origin) counts.offOriginRequests++
          if (url.origin === origin && url.pathname === '/auth/v1/logout')
            counts.logoutRequests++

          if (isDelete) {
            if (requestUrl !== origin + '/api/v1/account') {
              counts.unexpectedDeletes++
              await route.abort('blockedbyclient')
              counts.abortedDeletes++
              return
            }
            if (counts.eligibleDeletes !== 0) {
              counts.additionalDeletes++
              await route.abort('blockedbyclient')
              counts.abortedDeletes++
              return
            }
            // Claim the only eligible request synchronously before awaiting.
            counts.eligibleDeletes++
            await releaseGate.promise
            await route.fulfill({
              status: 503,
              headers: { 'Cache-Control': 'no-store' },
              json: { error: 'Account outcome unknown' },
            })
            counts.fulfilledDeletes++
            return
          }

          // Non-DELETE only: keep the original loopback context guard in charge.
          await route.fallback()
        } catch {
          // Report failure by count, never raw URL, credentials or error text.
          // An unsettled route may be safely aborted; never forward it.
          counts.handlerErrors++
          try {
            await route.abort('blockedbyclient')
          } catch {
            counts.handlerErrors++
          }
        } finally {
          counts.completed++
          inFlight.delete(completion.promise)
          completion.release()
        }
      }),
    release: releaseGate.release,
    drain: async (deadline: number) => {
      // New handler entries remain tracked until explicit context closure.
      while (inFlight.size !== 0) {
        await withinUnknownDeletionDeadline(
          Promise.all([...inFlight]),
          deadline,
          'Synthetic deletion route settlement timed out',
        )
      }
    },
    snapshot: () => ({
      ...counts,
      inFlight: inFlight.size,
      // A DELETE must have been fulfilled or locally aborted, never forwarded.
      // A nonzero number is an unaccounted disposition (not proof of forwarding).
      unaccountedDeletes:
        counts.deleteAttempts - counts.fulfilledDeletes - counts.abortedDeletes,
    }),
  }
}

for (const viewport of [mobile, desktop]) {
  test(
    'pending and uncertain deletion stays locked at ' +
      viewport.width +
      ' CSS px',
    async ({ page, context }, info) => {
      const guard = syntheticUnknownDeletionGuard(context)
      const start = performance.now()
      // Reserve cleanup time within the unchanged 25-second test budget.
      const uiDeadline = start + 14_000
      const preCloseDeadline = start + 16_000
      const closeDeadline = start + 19_000
      const finalDeadline = start + 21_000
      const localExpect = expect.configure({ timeout: 2_000 })
      const cleanupFailures: string[] = []
      let originalFailed = false
      let originalFailure: unknown
      let contextClosed = false

      try {
        await withinUnknownDeletionDeadline(
          guard.install(),
          uiDeadline,
          'Synthetic deletion guard registration timed out',
        )
        await withinUnknownDeletionDeadline(
          (async () => {
            page.setDefaultTimeout(2_000)
            page.setDefaultNavigationTimeout(3_000)
            await page.setViewportSize(viewport)
            expect(page.viewportSize()).toEqual(viewport)
            await page.goto('/sign-in')
            await signIn(page, recoveryAddress, initialPassword)
            const main = page.getByRole('main')
            const account = main.getByText('Email: ' + recoveryAddress, {
              exact: true,
            })
            const password = main.getByLabel('Current password')
            const consent = main.getByRole('checkbox')
            const submit = main.getByRole('button', {
              name: 'Delete my account',
            })
            const cancel = main.getByRole('button', { name: 'Cancel deletion' })
            const pending = main.getByRole('button', { name: 'Deleting…' })
            const signOut = main.getByRole('button', { name: 'Sign out' })
            const skip = page.getByRole('link', {
              name: 'Skip to main content',
            })
            const alert = main.getByRole('alert')
            const cleared = main.getByRole('status').filter({
              hasText: 'Deletion form cleared.',
            })
            const confirmed = main.getByText(
              /account deletion confirmed|account (?:was|has been) (?:permanently )?deleted/i,
            )

            await localExpect(page).toHaveURL(origin + '/account')
            await localExpect(
              main.getByRole('heading', { name: 'Your account' }),
            ).toBeVisible()
            await localExpect(
              main.getByRole('heading', { name: 'Delete account' }),
            ).toBeVisible()
            await localExpect(account).toBeVisible()
            await localExpect(password).toBeVisible()
            await localExpect(consent).toBeVisible()
            await localExpect(submit).toBeDisabled()
            expect((await expectNoOverflow(page)).viewport).toBe(viewport.width)

            // Normal fixture-only keyboard submission; the DELETE never reaches the API.
            await password.fill('fixture-form-input')
            await consent.check()
            await localExpect(submit).toBeEnabled()
            await localExpect(cancel).toBeEnabled()
            await submit.focus()
            await page.keyboard.press('Enter')
            await localExpect
              .poll(() => guard.snapshot().eligibleDeletes)
              .toBe(1)
            await localExpect(pending).toBeDisabled()
            await localExpect(consent).toBeDisabled()
            await localExpect(consent).toBeChecked()
            await localExpect(password).toHaveJSProperty('readOnly', true)
            await localExpect(cancel).toHaveCount(0)
            await localExpect(cleared).toHaveCount(0)
            await localExpect(confirmed).toHaveCount(0)
            await localExpect(alert).toHaveCount(0)
            await localExpect(account).toBeVisible()
            await localExpect(page).toHaveURL(origin + '/account')
            expect((await expectNoOverflow(page)).viewport).toBe(viewport.width)

            // Reach the read-only password by ordinary keyboard navigation
            // and attempt a repeat submit without bypassing disabled controls.
            await skip.focus()
            await page.keyboard.press('Enter')
            await localExpect(main).toBeFocused()
            await localExpect(page).toHaveURL(origin + '/account#auth-content')
            await page.keyboard.press('Tab')
            await localExpect(signOut).toBeFocused()
            await page.keyboard.press('Tab')
            await localExpect(password).toBeFocused()
            await page.keyboard.press('Enter')
            await localExpect(pending).toBeDisabled()
            expect(guard.snapshot()).toMatchObject({
              deleteAttempts: 1,
              eligibleDeletes: 1,
              unexpectedDeletes: 0,
              additionalDeletes: 0,
              fulfilledDeletes: 0,
              logoutRequests: 0,
            })

            // Only now permit the synthetic unknown disposition.
            guard.release()
            await localExpect(alert).toHaveCount(1)
            await localExpect(alert).toHaveText(
              'We couldn’t confirm the deletion result. Do not retry yet; sign in or contact support to check your account.',
            )
            await localExpect(alert).not.toContainText(
              'Account outcome unknown',
            )
            await localExpect
              .poll(() => guard.snapshot().fulfilledDeletes)
              .toBe(1)
            await localExpect(password).toHaveValue('')
            await localExpect(password).toHaveJSProperty('readOnly', true)
            await localExpect(consent).toBeDisabled()
            await localExpect(submit).toBeDisabled()
            await localExpect(cancel).toHaveCount(0)
            await localExpect(cleared).toHaveCount(0)
            await localExpect(confirmed).toHaveCount(0)
            await localExpect(account).toBeVisible()
            await localExpect(page).toHaveURL(origin + '/account#auth-content')

            await skip.focus()
            await page.keyboard.press('Enter')
            await localExpect(main).toBeFocused()
            await localExpect(page).toHaveURL(origin + '/account#auth-content')
            await page.keyboard.press('Tab')
            await expectVisibleFocus(signOut, main)
            await localExpect(alert).toBeVisible()
            await localExpect(alert).toHaveAttribute('role', 'alert')
            expect(page.viewportSize()).toEqual(viewport)
            expect((await expectNoOverflow(page)).viewport).toBe(viewport.width)
            expect(guard.snapshot()).toMatchObject({
              deleteAttempts: 1,
              eligibleDeletes: 1,
              unexpectedDeletes: 0,
              additionalDeletes: 0,
              fulfilledDeletes: 1,
              logoutRequests: 0,
            })
          })(),
          uiDeadline,
          'Synthetic deletion UI assertions exceeded their budget',
        )
      } catch (error) {
        originalFailed = true
        originalFailure = error
      } finally {
        // Release even if registration or any pending assertion fails.
        guard.release()
        try {
          await guard.drain(preCloseDeadline)
        } catch {
          cleanupFailures.push('PRE_CLOSE_ROUTE_SETTLEMENT')
        }
        try {
          // Both context routes remain registered. Do not unroute either.
          await withinUnknownDeletionDeadline(
            context.close(),
            closeDeadline,
            'Synthetic deletion owned context closure timed out',
          )
          contextClosed = true
        } catch {
          cleanupFailures.push('OWNED_CONTEXT_CLOSE')
        }
        try {
          // Count any route entered during closure and finish its handler.
          await guard.drain(finalDeadline)
        } catch {
          cleanupFailures.push('POST_CLOSE_ROUTE_SETTLEMENT')
        }

        const final = guard.snapshot()
        try {
          expect(contextClosed).toBe(true)
          expect(final.entered).toBeGreaterThan(0)
          expect(final.completed).toBe(final.entered)
          expect(final).toMatchObject({
            inFlight: 0,
            handlerErrors: 0,
            deleteAttempts: 1,
            eligibleDeletes: 1,
            unexpectedDeletes: 0,
            additionalDeletes: 0,
            fulfilledDeletes: 1,
            abortedDeletes: 0,
            unaccountedDeletes: 0,
            logoutRequests: 0,
            offOriginRequests: 0,
          })
          expect(cleanupFailures).toEqual([])
        } catch (error) {
          cleanupFailures.push('FINAL_CONTEXT_COUNTS')
          if (!originalFailed) {
            originalFailed = true
            originalFailure = error
          }
        }
        // Sanitized counts and closure status only; the auto fixture independently
        // asserts its original blocked-off-origin count on teardown.
        info.annotations.push({
          type: 'synthetic-unknown-deletion-counts',
          description: JSON.stringify({
            width: viewport.width,
            contextClosed,
            ...final,
            cleanupErrors: cleanupFailures.length,
          }),
        })
      }

      if (cleanupFailures.length !== 0) {
        const cleanupError = new Error(
          'Synthetic deletion cleanup failed: ' + cleanupFailures.join(', '),
        )
        if (originalFailed)
          throw new AggregateError(
            [originalFailure, cleanupError],
            'Synthetic deletion browser test and cleanup failed',
          )
        throw cleanupError
      }
      if (originalFailed) throw originalFailure
    },
  )
}
