# Hosted session and additional account-switch acceptance — 2026-12-19

**Status: PARTIAL. No feature merge approval.** Parent 6ce922d records earlier real email acceptance. User confirmed free-tier Fatimania project is development-only and authorized disposable account creation and cleanup. No real students or production services used.

## Real hosted session checks
Using two independent SDK sessions for the same newly confirmed synthetic user and actual Hono account request handler configured with the development provider's public key:

- Both sessions independently signed in; each own account GET returned 200, exact own fields only, and no-store. Missing bearer => 401/no-store; unexpected alternate-user query => 400/no-store.
- Local sign-out of session A: still-unexpired A access token was denied by Hono 401/no-store, A refresh token was rejected (400 refresh_token_not_found); B retained access, 200/no-store.
- Global sign-out with a fresh pair: both still-unexpired access tokens rejected by Hono 401/no-store; both refresh tokens denied (400 refresh_token_not_found).
- Separate SDK getUser denial assertions reported FAIL because SDK returned 400 and an unrecognized normalized error rather than the expected raw 401/403. The independent SDK regression demonstrates that SDK can normalize provider 403 into an error with status 400; raw upstream status was not retained on this live run. Do not mark the complete provider matrix PASS solely from these results. Actual Hono and refresh-denial checks were observed.
- Exact synthetic account removed in dashboard; old password sign-in denied; sandbox message deleted. Dashboard cleanup is not app deletion acceptance.

## Account-switch regression
Independent review reproduced deletion form state leaking across user switches and stale deletion completion triggering sign-out of a different displayed account. Added identity-keyed remount, unmount guard, latest committed owner plus SDK current-session identity check before local sign-out, and safe confirmed deletion status if session handoff cannot safely complete. This addresses observed pre/post-commit races; the SDK does not make compare-and-sign-out atomically conditional across tabs. No claim of absolute cross-tab atomicity.

Eight new account-switch regression scenarios and the existing suite passed (79 web + 57 API = 136 total). Web and API lint, typecheck, builds and formatting passed via direct workspace CI-equivalent commands with matching installed dependencies; pnpm wrapper attempted a reinstall and was not used. No live account was deleted through the application.

Separately on 6ce922d, direct Hono plus Vite-proxied localhost health/account transport (5/5) and actual React App/SDK/Hono jsdom smoke with a synthetic provider (1/1) passed. These are not real Chromium or hosted accessibility evidence.

## Remaining gates
Actual app browser recovery completion, app deletion with approved server-only dev key, authenticated keyboard/mobile/accessibility, full provider/email-change acceptance or approved scope deferral, and historical incident disposition remain open. Cloud remote browser couldn't reach local Vite, and official Playwright browser download was denied; no circumventing network/browser restrictions. Native authorized isolated checkout at exact PR head with installed browser is a viable next test environment. Do not merge while mandatory acceptance remains open. No secrets, fixture credentials, links, codes or private records recorded.

The owner deferred the five-participant usability study until the website is complete and before real-user access. It is not run or passed and does not gate the internal merge. The technical gates above remain required.
