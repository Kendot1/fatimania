# Data Model: Authentication and Account Management

Status: proposed; no schema migration or identity-store duplication is approved by this document. The [Auth Core milestone](spec.md#owner-approved-internal-auth-core-milestone) retains this model's recovery and deletion outcomes; the signed-in settings password/email-change portions describe required follow-up, not active capabilities.

## Provider-owned identity and sessions

- Account: provider user ID, registered email, confirmation state, provider-managed password credential. One user owns zero or more sessions. No profile or student eligibility is inferred from email. Accept any valid email; enforce provider uniqueness and generic duplicate responses.
- Session: provider-managed session identifier, access and refresh credentials. JWT validity alone does not prove a live session. Required outcomes, not verified provider behavior: recovery must invalidate all pre-existing sessions; password change must invalidate other sessions while retaining the initiating session; sign-out must end the current session; deletion must invalidate access. Native email-change session effects are unverified and must not be promised.
- Confirmation/recovery authorization: provider-managed purpose, account/address binding, expiry and consumption state; never expose token material. Invalid, expired, consumed or wrong-purpose links are denied; behavior of replaced email-change requests follows the provider and is unverified.

## Email-change lifecycle

Documented general session behavior: Supabase JS normally refreshes sessions automatically; explicit sign-out has local, others and global scopes, and revoked access tokens may remain valid until expiry. These facts do not establish what email-change completion does to any session. The post-change access-token claims, refreshability and device sessions are unverified and must be observed before the interface makes claims. See [sessions](https://supabase.com/docs/guides/auth/sessions) and [sign-out](https://supabase.com/docs/guides/auth/signout).

An email-change request through the account interface requires application-level current-password reauthentication and native confirmation of both addresses. The existing email remains effective until both are confirmed. Native request replacement, device, and session behavior must be documented from supported behavior and verified locally, not assumed. Application-only reauthentication may be bypassed by direct provider requests; no custom confirmation or identity infrastructure is approved. If native security or usability is unsuitable, recommend deferring this interface to the owner.

## Deletion lifecycle

An authenticated user's own account can transition to permanently deleted only after current-password reauthentication and explicit confirmation. Failed reauthentication, absent explicit deletion confirmation, or cancellation leaves it unchanged. Hard deletion removes provider authentication data and blocks subsequent authentication and all prior access; handling data introduced by later features is deferred to those features. Completion must not be reported when outcome is unknown.

## Database authorization model

No application account/profile table is justified solely to mirror Auth. If a database predicate is necessary for the approved immediate-revocation rule, a narrowly scoped, audited migration may add only that predicate and minimal grants; access to provider-managed session data must not be exposed. For any feature-owned tables, use migrations, default-deny RLS and least-privilege grants, user-scoped access and independent live-session checks. Test cross-user, anonymous, revoked and direct-data paths. Do not store raw credentials, tokens, evidence, or verification status. Predicate compatibility and accessible provider session state are unverified and explicitly block a final security design.

## Validation

Registration, change and reset require at least 12 characters, with no individual uppercase/lowercase/digit/symbol requirement. Apply at provider boundary as well as UI. No institutional-email requirement. Password changes use native current-password enforcement, email changes require application-level reauthentication (not assured at the provider boundary), and deletion requires trusted server-side current-password reauthentication. Student-restricted access remains denied without independently established eligibility.
