# Implementation Plan: Authentication and Account Management

**Branch**: `feature/002-authentication-account-management` (feature directory `002-authentication-account-management`) | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)

**Input and approval**: The owner conditionally approved the revised technical architecture, accepted the three documented technology-specific checklist exceptions, and approved the task list and initial local feasibility phase. Report per-capability decisions before dependent production implementation. Unverified security guarantees are not accepted as proven; preserve all mandatory security requirements.

## Summary

Use the existing React/Vite SPA, Hono modular API and Supabase Auth/PostgreSQL for email/password registration and confirmation, sign-in/out, recovery, persistent sessions and account controls. The frontend offers accessible flows; provider owns identity and credentials; Hono independently authenticates protected actions; PostgreSQL RLS enforces user-scoped authorization. No profile or duplicate identity store.

Critical security constraint: issued Supabase JWTs can outlive revoked sessions. Owner retains native Supabase Auth and requires investigation of live-session validation for mandatory immediate denial; password recovery and deletion requirements remain unchanged. Email changes use application-level reauthentication and native dual confirmation; direct provider calls may bypass the app check, an explicitly accepted trade-off. Native email-change session effects are unverified. See [research.md](research.md). No custom JWT issuance, refresh management, separate session system, or custom email-confirmation infrastructure without further approval.

## Technical Context

**Language/Version**: TypeScript 6.0.3, Node 24.15+ within 24.x, pnpm 10.25.0.

**Primary Dependencies**: React 19, Vite 8, React Router, Tailwind/shadcn Base UI, Zod, Hono. Both installed apps report Supabase JS and Auth JS 2.120.0; installed CLI 3.6.0. Auth server version and compatibility with each required behavior remain unverified. TanStack Query only where useful. Browser E2E runner not currently configured; justify any addition.

**Storage**: Supabase Auth identity/session storage and PostgreSQL; no account mirror. Potential narrow migration for live-session enforcement only if proven necessary and safe.

**Testing**: Existing Vitest/React Testing Library and Hono app.request; hosted development Supabase Auth/RLS integration and multi-context browser checks, including revoked but unexpired tokens at application and direct data boundaries. See [quickstart.md](quickstart.md).

**Target Platform**: Responsive client-side browser SPA and Node API; dedicated hosted Supabase development project, isolated from production. Production email/hosting is not configured.

**Project Type**: pnpm workspace web application and modular backend.

**Performance Goals**: Spec SC-001–008; no unapproved throughput targets. Fail-closed revocation is required, not merely a short JWT expiry.

**Constraints**: Synthetic data; exact allowlisted redirects; no hosted migrations until the exact `fatimania-dev` project is verified, pending migrations and RLS policies reviewed, and exact remote changes approved; never reset a hosted database. Keep development isolated from production; owner review gates; provider and cross-boundary authorization require hosted development evidence.

**Scale/Scope**: Early-stage pilot; no assumed production concurrency. No verification, profiles, feeds or extra account controls.

## Constitution Check

Pre-research: conditional pass for scope and architecture, with the three technology-specific checklist exceptions accepted by the owner; no constitution waiver claimed. Preserve student eligibility separation, privacy, SPA/backend stack, user-scoped RLS and synthetic data; no deployment or remote reset.

Post-design: architecture conditionally approved; task list reviewed and initial local feasibility authorized. Security evidence is a mandatory initial implementation prerequisite, not a further documentation-review prerequisite. The security feasibility phase and its go/no-go decision below must precede affected production implementation and feature acceptance. No unverified guarantee is approved as proven. Keep unnecessary direct data paths closed, user-scoped RLS and independent backend authentication.

**Planning tooling**: The prescribed `.specify/scripts/powershell/check-prerequisites.ps1 -Json -PathsOnly` and `setup-plan.ps1 -Json` could not be run in this environment because `pwsh` was not found. The feature directory and checked-out branch were inspected directly; no official Spec Kit skills or scripts were modified. Resolve tooling before relying on PowerShell-only automation in a later phase. The owner subsequently approved the task list and local feasibility phase.

## Project Structure

### Documentation (this feature)

`specs/002-authentication-account-management/`: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/authentication.md`, `quickstart.md`, `tasks.md`, and local feasibility evidence.

### Source Code (repository root)

- `apps/web/src/`: existing entry, static App, and `components/ui`; proposed feature-local auth screens, route guards and client helpers; reuse `apps/web/components.json` Base UI conventions.
- `apps/api/src/app.ts`: existing route registration and testable Hono app; `index.ts` serves it. Proposed middleware and account routes; no listener in test imports.
- `supabase/config.jsonc`: existing local settings; proposed version-controlled config changes after approval. Proposed `supabase/migrations/` and `supabase/tests/` only if needed for safe enforcement.
- `apps/web/vite.config.ts`: existing `/api` proxy to port 3000. Retain separate development commands; verify live transport separately.

**Structure Decision**: Keep existing workspace and modular monolith. No new identity database, profile or broad design system. Public config in browser; privileged Auth credentials only server-side.

## Initial security feasibility phase — mandatory go/no-go

The initial local feasibility phase is historical evidence only. Per the owner's environment decision, manual Feature 002 acceptance uses only a dedicated hosted development Supabase project and synthetic disposable accounts; do not rely on local Supabase for manual acceptance. Before any hosted migration, verify the exact target project is named `fatimania-dev`, inventory pending migrations and RLS policies, present the exact remote changes, and obtain owner approval. Never reset a hosted database. Keep development isolated from production, including email, callbacks, secrets and any external integrations. Minimal isolated tests are not production acceptance. Use supported Supabase mechanisms; do not build a separate identity, token or session system.

Record each check as PASS, FAIL, BLOCKED or NOT RUN with the tested hosted development Auth/client versions, configuration, scope, sanitized evidence and requirement references. Distinguish provider-only behavior from intended application behavior. Never record passwords, tokens, project secrets or confirmation links.

- **Session lifecycle and protected resources (FR-004–005, NFR-002):** test authenticated, anonymous, expired, revoked and other-user cases; use still-unexpired access tokens and refresh tokens after sign-out against representative Hono and applicable direct-data/RLS paths. Validate fail-closed behavior, user-scoped access, permissions and closure of unnecessary surfaces. A session-row check alone does not establish inactivity or time-box validity.
- **Recovery and password change (FR-006, FR-014):** using multiple sessions, verify native password enforcement and the recovery exception, old/new credential outcomes, denial of all pre-reset sessions and retention only of the initiating settings-change session. Test unexpired access and refresh tokens across applicable boundaries and direct provider entry points.
- **Deletion (FR-016):** demonstrate trusted server-side current-password verification bound to the authenticated user, explicit confirmation, cross-user and failure denial, and hard-delete behavior including old credentials, refresh tokens and unexpired access tokens at applicable boundaries. Check failure and unknown-outcome handling without deleting non-test accounts.
- **Email change (FR-015):** verify application reauthentication, both native email confirmations and the effective old address until completion; observe real session, token, confirmation-order, device and pending/recovery behavior. Direct provider calls may bypass the application check, as explicitly accepted. If native security or usability is unsuitable, stop the email-change interface and present deferral to the owner rather than build custom infrastructure.

**Decision gate:** Distinguish provider-only behavior, representative local Hono/data-boundary verification, and final application-boundary verification. Representative results never substitute for final implementation tests. Record a go/no-go for each area against the approved requirements, with evidence and any limitations. GO requires sufficient passing local evidence for its mandatory behaviors and a reviewed, proportionate path to enforce all relevant application and data boundaries. A failed, blocked or untested mandatory behavior is NO-GO for the affected implementation and acceptance; report the limitation and feasible alternatives to the owner without weakening requirements. Independent work may proceed only if it does not depend on the failed gate or expose the affected capability. Repeat targeted acceptance tests against the actual implementation; a feasibility result alone is not final acceptance. If local test scaffolding cannot represent a necessary boundary, mark that boundary blocked rather than infer success.

### Internal Auth Core acceptance

The [owner-approved milestone](spec.md#owner-approved-internal-auth-core-milestone) defers only the signed-in settings password and email changes. The password-change portions of FR-008, FR-014 and SC-007 and the email-change portions of FR-008, FR-015, SC-007 and SC-008 remain open for the [full-feature follow-up](tasks.md#owner-approved-auth-core-scope-and-follow-up). Keep both controls and mutation endpoints unavailable, and keep the email-change callback inactive; the earlier NO-GO and unverified results are not changed by the deferral.

Before the internal merge, finish exact-candidate evidence for the remaining hosted development provider, Hono and applicable direct-data authorization paths, including sign-out and password recovery with prior-session denial, and actual app-initiated hard deletion. Keep trusted current-password verification, explicit confirmation, safe unknown-outcome handling, and prior-access denial mandatory for deletion. Finish the 320/1440 CSS px keyboard and accessibility matrix and owner visual review for exposed flows, plus final security/history review, convergence and current-head CI. Synthetic browser and unit checks supplement hosted evidence; they do not replace it.

The five-participant usability study remains deferred until the complete website is ready for pre-pilot testing, before real-user access. An internal merge is not deployment, full Feature 002 acceptance, or automatic approval of a dependent feature.

## Proposed design and sequence

1. The owner approved the task list and authorized the initial local security feasibility phase. Record and report its mandatory go/no-go decisions before dependent production implementation.
2. After task review and the relevant GO decisions, implement minimal frontend routes `/register`, `/sign-in`, `/forgot-password`, `/reset-password`, `/auth/confirm`, `/account`; provide loading/session initialization and safe local redirects. Reuse Tailwind/Base UI, visible focus, accessible labels/errors and responsive states.
3. Supabase Auth owns credential storage, native current-password enforcement for password changes, recovery, dual-email confirmation and sessions. Hono independently validates protected requests and performs trusted deletion reauthentication; the application requires reauthentication for email change but provider direct access may bypass it. Never claim that check is provider-enforced.
4. Close unnecessary direct data-access surfaces by default; add only necessary least-privilege migrations/RLS and evaluate the documented live-session check. Verify mandatory recovery and deletion denial with still-valid access and refresh tokens at all applicable application and data-access boundaries. Do not introduce a separate session system or custom JWT issuance.
5. Validate unit, Hono integration, live provider and RLS, multi-device browser and responsive/accessibility scenarios in [quickstart.md](quickstart.md); run available lint, typecheck, tests, format-check, build, and independent live proxy smoke. User-study outcomes remain unverified until observed.

## Complexity Tracking
