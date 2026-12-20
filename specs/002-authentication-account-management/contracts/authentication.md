# Interface Contracts: Authentication and Account Management

Status: proposed design; endpoints below do not exist yet. Names and exact operation ownership remain conditional on provider-feasibility and security review, not a claim that Hono interception blocks direct Auth endpoints. All sensitive bodies and URL parameters are excluded from logs.

For the [internal Auth Core milestone](../spec.md#owner-approved-internal-auth-core-milestone), the signed-in password and email settings operations below are follow-up contracts only. Do not expose their controls or ordinary mutation endpoints. Keep the email-change callback inactive, with safe sign-in fallback only. Registration confirmation, password recovery, caller-bound account read, and permanent hard deletion are retained.

## Browser and provider flows

- `/register`: email and password; generic acknowledgment; provider email confirmation before sign-in. At least 12 characters, no mandatory categories. No institutional-email requirement.
- `/sign-in`: email/password; generic failure for unconfirmed and invalid credentials; accessible confirmation-resend request for everyone.
- `/forgot-password` and `/reset-password`: generic request response; valid purpose-bound unexpired unused recovery authorization required; new password policy; old sessions denied; success and sign-in link.
- `/auth/confirm`: purpose-specific provider-supported confirmation handling with exact allowlisted redirects; do not assume cross-device completion, auto-sign-in behavior or all-session invalidation for email changes. Verify the actual native flow before presenting claims; strip sensitive URL state.
- `/account`: protected; email and confirmation status; reauthenticated permanent deletion; settings password and email changes are follow-up only. Load session state before routing; redirects are same-origin allowlisted paths, never arbitrary user-supplied URLs. Public links do not confer student eligibility.

Provider SDK calls versus Hono ownership remain candidates: native signup/sign-in/resend/recovery, provider-enforced current-password password changes and session handling; application-level reauthentication before native email change; trusted server-side reauthentication and restricted deletion. Direct provider email mutation may bypass the application check; this is an explicit approved trade-off, not a provider guarantee. If native email change is unsuitable, recommend deferral.

## Hono account operations (proposed)

Every protected route authenticates a bearer token and validates a live session independently, rejects anonymous/expired/revoked users before domain actions, and binds target user to verified identity, never request-provided IDs. Route validates body with Zod, service owns rules, repositories use user-scoped credentials. Private admin capabilities are isolated from ordinary RLS-bound paths.

| Route | Request | Success | Security / failure |
| --- | --- | --- | --- |
| GET `/api/v1/account` | no body | 200 `{email, emailConfirmed}` for caller | 401 missing, invalid, expired, revoked; no cross-user lookup |
| POST `/api/v1/account/password` (follow-up only) | `{currentPassword, newPassword}` | 200 completion; retained caller session | 400 invalid input; 401 invalid session or reauthentication; other sessions invalidated; direct-provider enforcement and recovery exceptions must be tested |
| POST `/api/v1/account/email-change` (follow-up only) | `{currentPassword, newEmail}` | 202 generic accepted/pending | application-level reauthentication and native dual confirmation; provider direct calls may bypass application check; no custom supersession or session guarantees |
| DELETE `/api/v1/account` | `{currentPassword, confirmDeletion: true}` | 204 only after confirmed hard deletion | 400 missing explicit confirmation; 401 invalid auth/reauthentication; no target ID; unknown outcome not success |

Exact error status for reauthentication, conflict and delivery must not leak identity or sensitive information. 429 gives safe retry guidance, 5xx gives safe generic failure, no stack traces. Never expose token, password, evidence, or user enumeration through response differences. Email-change completion follows supported provider behavior; no custom completion or identity system is approved. Verify actual native session behavior before presenting it to users.

## Database contract

User-scoped domain access enforces RLS, least-privilege grants and live-session validity independently of Hono, including direct requests. No account-table mirror or private key in browser. Any proposed SECURITY DEFINER helper has fixed search path, caller-bound signed identity/session, minimal boolean result and least execute grants; no arbitrary user/session argument and no raw session rows. These are design constraints, not a proven implementation. Default deny when verification unavailable. Test view/function/grant bypasses and live unexpired revoked JWTs.

## Traceability

FR-001–003 registration/sign-in; FR-004–006 session/recovery; FR-007 errors; FR-008–010 account ownership and student boundary; FR-011–013 accessibility/minimization; FR-014–016 sensitive operations. See `../spec.md` and `../research.md` for the full acceptance matrix and unresolved gates.
