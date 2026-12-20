# Windows browser authentication acceptance — 2026-12-19

Status: partial acceptance. Tested application source `41300d4` (unchanged at docs-only `e1aadc8`) in Edge InPrivate with a loopback API and frontend, the confirmed non-live hosted Supabase project, and a disposable Mailtrap fixture. No production settings or real-user data changed.

## Observed

- Signed-out navigation to Account redirected to sign-in. Signup submitted the synthetic fixture, Mailtrap received the confirmation, and opening it in the initiating browser completed the app confirmation. The app removed callback material from the address.
- Sign-in and session restoration after reload worked. The first authenticated Account fetch returned 503. Node reported a TLS certificate-chain verification error before reaching Supabase. The isolated Windows process used Node’s supported system CA option with verification still enabled; the upstream user request and Hono Account then both returned 200. No application or global trust changes.
- The first reset email arrived and opened the reset form, but the app did not verify the link on submit. Cause unconfirmed. One fresh targeted retry recorded successful exchange and recovery-method verification, then the app confirmed the update. The old password failed; the replacement password signed in. One pre-reset browser session was denied (provider 403, Hono 401); this does not establish a complete revocation matrix.
- Signed-out pages rendered at 320 CSS px; recovery and signed-in Account were inspected at 1440 CSS px. Account details and labels fit at 320 CSS px. Keyboard focus was visible on tested controls; keyboard sign-out removed Account details and a subsequent protected navigation redirected to sign-in. Not a complete accessibility matrix.
- Signed out, removed the exact disposable user through the development dashboard, and removed the three matching sandbox messages. Dashboard cleanup is not proof of the application's deletion flow. No recipient, password, token, callback URL, or provider payload retained in this report.

## Still open

Complete remaining technical acceptance, including app-initiated account deletion using approved server-only development configuration, the full negative recovery and accessibility matrix, and the separately held email/password-change requirements or owner-approved rescoping. The initial reset failure remains unexplained. The five-participant study is deferred, not passed, until before real-user access.
