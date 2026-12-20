# Fatimania authentication in Chromium

From the workspace root, after the locked dependency install:

    pnpm --filter web exec playwright install chromium
    pnpm --filter web exec playwright test --config playwright.auth.config.ts

On CI, install Chromium with the official `--with-deps` option. The runner
starts and stops the test app on its own loopback interface; it does not need
a tunnel, remote web app, `.env`, Supabase project, or mailbox. Port 5179 must
be free. Browser tracing, screenshots and video are off.

This runs the real web routes, SDK, and Hono Account API. An in-memory test
issuer and test mailbox supply only fixed `example.test` addresses and
ephemeral synthetic sessions; no administrator key is configured. The suite
records actual Chromium reflow and keyboard/focus checks. If Chromium uses
overlay scrollbars, a labelled test-only CSS reservation limits grid content
width while preserving the original media-query viewport.

A passing run is not evidence of real email delivery, hosted authentication
or token revocation, a successful deletion, operating-system assistive
technology, or a five-person usability study.
