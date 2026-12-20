# Hosted authentication acceptance — partial evidence, 2026-12-19

**Status: PARTIAL / NOT READY FOR MERGE.** This is evidence for Feature 002 candidate `b4ca5ba`, not approval to change production or mark task checkboxes complete. The owner confirmed the Fatimania free-tier project has no live users and is designated development-only despite the dashboard's default main branch label. No student records or production services were used.

## Configuration verified
- The owner approved an isolated free Mailtrap Email Sandbox, with no auto-forwarding. Custom SMTP was saved and real test delivery observed; no secrets are recorded.
- Owner-approved development settings: confirmed signup required, email provider enabled, minimum password length 12, no additional category rules, secure dual-address email confirmation enabled, frontend site origin localhost:5173 with exact /auth/confirm and /reset-password callbacks. No wildcard redirects. No migrations, billing changes, remote resets or settings-password-change release changes.
- Public schema and migration inventory empty; no domain tables intentionally added. Hosted settings password change remains held; email-change exposed functionality remains on hold.

## Observed results
| Check | Outcome |
| --- | --- |
| Provider weak-password signup, 11 characters | PASS: HTTP 422 weak_password; no account created |
| Valid disposable signup | PASS: no provider error, no session before confirmation |
| Sign-in before confirmation | PASS: HTTP 400 email_not_confirmed; no session |
| Actual confirmation email | PASS: received in Mailtrap and matched expected synthetic fixture; provider confirmation action followed |
| Provider sign-in after confirmation | PASS: session issued to same disposable identity; getUser returned same identity |
| Provider sign-out | PASS: sign-out succeeded; subsequent client getUser lacked a session |
| Password recovery request & delivery | PASS: request accepted, real recovery email received, correct provider and recovery callback target; no password reset completion claimed |
| Missing/invalid bearer local API configured against hosted dev | PASS on observed requests: 401 and Cache-Control no-store; one transient 503 on a cold upstream request; independent same-token reruns returned 401 |
| Cleanup | PASS: exact authorized synthetic user deleted in dashboard, old credentials then returned invalid_credentials; both disposable email messages removed |
| CI on original candidate | PASS: lint, typecheck, tests, build and format; GitGuardian passed; 128 local automated tests |

## Still NOT RUN or BLOCKED
- Actual authenticated browser app E2E, PKCE exchange and password reset completion. The cloud browser could not reach the local Vite server; local shell startup/health and provider-only tests do not substitute. Need a supported isolated browser environment running both app entry points.
- Multiple concurrent sessions and still-unexpired revoked-token checks at actual hosted API/direct boundary; cross-user and dependency failures need complete matrix.
- App reauthenticated deletion/unknown outcomes and actual provider hard deletion lifecycle; dashboard fixture cleanup is not app feature acceptance.
- Dual email-change confirmation order, replay, reauthentication, callback and session matrix; keep gated/off until supported and accepted. Settings password-change NO-GO remains.
- Complete authenticated keyboard/mobile accessibility and the separately measured five-participant usability criterion. Do not claim unavailable evidence.
- Review historical security issue disposition; current CI success does not establish that all prior exposures were remediated.

No real user emails, credentials, tokens, codes, confirmation URLs or raw message bodies retained in this evidence. Controlled sandbox is for development only; switch to reviewed live email delivery before a real deployment.
