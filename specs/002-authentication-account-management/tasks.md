# Tasks: Authentication and Account Management

**Input**: `specs/002-authentication-account-management/` — `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/authentication.md`, `quickstart.md`.

**Status**: Approved task list; per-capability decisions and current acceptance evidence are recorded in `feasibility.md`. Checkbox completion is reconciled in the append-only convergence phase below; do not change reviewer-owned checklist markers. The [Auth Core scope and settings follow-up](#owner-approved-auth-core-scope-and-follow-up) control the internal milestone; no task or result is passed by deferral.

**Format**: `[P]` denotes independent work on different files after stated prerequisites; story labels map to `spec.md`. Paths below describe proposed files, not existing implementation. Auth identities and sessions remain provider-owned; no account mirror or custom identity system is authorized. `data-model.md` describes fields in prose, not as formal `Entity.field` definitions; references below identify the matching entity and field in that prose without inventing a schema.

## Phase 1: Mandatory security feasibility

Setup below is solely for the initial local feasibility phase; production implementation begins only after the applicable GO decision.

- [X] T001 Inspect `supabase/README.md`, `supabase/config.jsonc`, workspace scripts in `package.json`, and local service/port ownership; record a non-destructive disposable-account test approach in `specs/002-authentication-account-management/feasibility.md` without secrets or hosted access.
- [X] T002 Verify the existing Vitest runners and local Supabase CLI from `apps/web/package.json`, `apps/api/package.json`, and `package.json`; document runner and Auth server versions plus any missing prerequisites in `specs/002-authentication-account-management/feasibility.md` before executing tests.
- [X] T003 Configure local-only Auth confirmation, password policy, dual-email confirmation, native current-password enforcement and exact redirects in `supabase/config.jsonc` after the task review and appropriate local authorization; preserve existing data and do not reset remote or local databases.

### Local feasibility tests and go/no-go

**Purpose**: Use local disposable accounts and minimal isolated test scaffolding only; no external or hosted experiments. Record PASS, FAIL, BLOCKED or NOT RUN, local server/client versions, sanitized evidence, applicable boundary and requirement IDs. An unavailable test is not a pass. Do not log secrets, tokens or links.

- [X] T004 Build minimal isolated local fixtures and representative Hono/data-boundary test scaffolding in `supabase/tests/auth-feasibility/`; use a verified existing Vitest runner or explicitly configure discovery before execution, preserve existing data and keep credentials out of logs.
- [X] T005 Test session lifecycle, sign-out, unexpired revoked JWTs and refresh tokens, anonymous/expired/other-user denial, fail-closed behavior, Hono and applicable direct-data/RLS boundaries using `supabase/tests/auth-feasibility/session.test.ts`; assess session-row and timeout limitations and closure of unused surfaces. See feasibility evidence for expiry and unused-surface limitations.
- [X] T006 Test local recovery and settings password change with multiple sessions, direct provider entry points, native current-password enforcement and recovery exception in `supabase/tests/auth-feasibility/password.test.ts`; test prior unexpired access and refresh tokens at applicable boundaries. Verification executed: recovery GO, settings password change NO-GO, not an acceptance pass.
- [X] T007 Test account-bound trusted server-side password verification, explicit deletion confirmation, cross-user denial, hard deletion and unknown/failure outcomes in `supabase/tests/auth-feasibility/deletion.test.ts`, including old credentials, refresh tokens and unexpired JWTs at applicable boundaries.
- [X] T008 Test both native email confirmations, effective old address until completion, app-level reauthentication and direct-provider bypass, confirmation order, replay, devices, pending and actual session behavior in `supabase/tests/auth-feasibility/email-change.test.ts`; do not require superseded guarantees. Device behavior is representative independent Auth sessions; browser device checks belong to final acceptance.
- [X] T009 Record per-area GO/NO-GO in `specs/002-authentication-account-management/feasibility.md` with sanitized evidence, boundaries, provider versions and limitations for T005–T008; stop each affected implementation on failed, blocked or untested mandatory requirements and present alternatives to the owner. If native email change is unsuitable, present interface deferral; do not weaken requirements.
## Phase 2: Foundational implementation

- [X] T010 After the session GO and task review, implement shared fail-closed bearer authentication and user-scoped request handling in `apps/api/src/middleware/auth.ts`, using the proven supported approach; do not expose privileged keys or trust client roles.
- [X] T011 After the session GO, close unnecessary direct Data API, Storage and Realtime paths. No application tables require a migration; local configuration and gateway verification are recorded in `feasibility.md`.
- [X] T012 Add isolated browser Auth client, safe redirect handling and initializing/authenticated/unauthenticated session state in `apps/web/src/features/auth/session.tsx`; never treat client guards as authorization. Verified by session tests and workspace typecheck.
- [X] T013 Integrate Hono routes and React Router scaffolding in `apps/api/src/app.ts` and `apps/web/src/App.tsx` after T010–T012; keep `apps/api/src/index.ts` as the listener, not an imported test side effect. Route/component and API suites pass; listener remains separate.

**Feasibility status**: Durable checks and per-capability decisions for T004–T009 are recorded in `feasibility.md`. GO permits affected implementation, not acceptance. Settings password change is NO-GO; unaffected work may proceed only without exposing or depending on it. The account-read portion of T028 is implemented and tested; the password-change portion remains blocked. T010–T013 require the session GO. Repeat checks on actual implementation; feasibility is not acceptance.

## Phase 3: User Story 1 — Register and confirm email (P1)

**Goal**: Register any valid email with a password and confirm ownership without granting student eligibility.
**Independent test**: Register a disposable non-institutional account, verify confirmation and denial cases, and establish that no student status is granted.

- [ ] T014 [P] [US1] Add registration, duplicate response, password-policy, email-confirmation replay/expiry/wrong-purpose and no-eligibility tests in `apps/web/src/features/auth/register.test.tsx`.
- [ ] T015 [US1] Implement native signup and resend flows in `apps/web/src/features/auth/register.tsx`, applying the provider-owned Account email and credential constraints in `data-model.md` under “Provider-owned identity and sessions” and “Validation”; expose generic responses and accessible field errors.
- [ ] T016 [US1] Implement provider-supported confirmation and safe redirect handling in `apps/web/src/features/auth/confirm.tsx`, applying Confirmation/recovery authorization purpose, expiry and consumption constraints in `data-model.md` under “Provider-owned identity and sessions”; do not infer student eligibility.
- [ ] T017 [US1] Register signup and confirmation routes in `apps/web/src/App.tsx` and run T014 plus local provider-boundary checks in `specs/002-authentication-account-management/quickstart.md`; record outcomes in `specs/002-authentication-account-management/feasibility.md`.

## Phase 4: User Story 2 — Sign in and sign out (P1)

**Goal**: Maintain valid sessions across refresh and deny protected access after current-session sign-out.
**Independent test**: Sign in with a confirmed account, refresh, sign out, and attempt direct access using its still-unexpired token.

- [X] T018 [P] [US2] Add sign-in, unconfirmed/generic errors, refresh, sign-out and initialization tests in `apps/web/src/features/auth/sign-in.test.tsx`. Existing sign-in/session/App suites and full web suite pass; live denial acceptance remains open.
- [X] T019 [P] [US2] Add protected endpoint tests for valid, missing, expired, revoked and cross-user credentials in `apps/api/src/middleware/auth.test.ts`. Existing middleware tests and full API suite pass; live boundary acceptance remains open.
- [X] T020 [US2] Implement sign-in, universally available confirmation resend and explicit local sign-out in `apps/web/src/features/auth/sign-in.tsx`; apply Session identifier and credential lifecycle constraints from `data-model.md` under “Provider-owned identity and sessions”. Verified by sign-in/accessibility suites.
- [ ] T021 [US2] Integrate protected routing and loading/denial states in `apps/web/src/App.tsx` and repeat T018–T019 with live unexpired revoked tokens on applicable boundaries per `specs/002-authentication-account-management/quickstart.md`.

## Phase 5: User Story 3 — Recover a password (P1)

**Goal**: Recover through valid email authorization and end every pre-existing session.
**Independent test**: Reset a disposable confirmed account, verify old/new credentials and immediate denial of all prior sessions at applicable boundaries.

- [X] T022 [P] [US3] Add recovery request, generic response, password-policy and invalid/expired/consumed/wrong-purpose authorization tests in `apps/web/src/features/auth/recovery.test.tsx`. Recovery component and workspace suites pass; live invalid-state acceptance remains open.
- [X] T023 [US3] Following recovery GO, implement supported recovery and reset flows in `apps/web/src/features/auth/recovery.tsx`, applying Account credential validation and Confirmation/recovery authorization expiry/consumption rules in `data-model.md` under “Validation” and “Provider-owned identity and sessions”; preserve all-pre-existing-session invalidation. Verified by current recovery components and workspace checks; browser acceptance remains open.
- [ ] T024 [US3] Integrate recovery routes in `apps/web/src/App.tsx` and run T022 and multi-session live acceptance tests against Hono and applicable direct boundaries in `specs/002-authentication-account-management/quickstart.md`; escalate any failed requirement.

## Phase 6: User Story 4 — View and manage account (P2)

**Goal**: Display only the caller's account and securely change password, change email and delete the account. Auth Core retains caller-bound display and hard deletion; only the two signed-in settings changes move to T062.
**Independent test**: Inspect a disposable account, exercise each permitted action and its rejection cases, and verify cross-user denial and required session outcomes.

- [ ] T025 [P] [US4] Add account read, cross-user and password-change contract tests in `apps/api/src/modules/account/account.test.ts`, including native enforcement, failure cases and current/other session outcomes. Only the settings-password test portion is deferred to T062; account-read and cross-user verification remain required.
- [X] T026 [P] [US4] Add deletion contract and trusted-reauthentication tests in `apps/api/src/modules/account/deletion.test.ts`, including explicit confirmation, invalid credentials, cross-user attempts, provider errors and unknown outcomes. Unit and Hono route tests pass; live deletion acceptance remains open.
- [ ] T027 [P] [US4] Add email-change and account UI tests in `apps/web/src/features/account/account.test.tsx` for reauthentication, dual confirmation, old-address protection, safe feedback and native session observations. Only settings email-change scenarios are deferred to T062; account UI evidence for exposed flows is still required.
- [X] T028 [US4] Following session GO implement caller-bound account reads; implement password operations only following password-change GO in `apps/api/src/modules/account/routes.ts` and `apps/api/src/modules/account/service.ts`. If decisions differ, split these portions and do not expose the blocked capability; apply Account email, confirmation state and credential rules from `data-model.md` under “Provider-owned identity and sessions” and “Validation”. Account reads are caller-bound; password change remains unimplemented/unexposed per NO-GO. Unit/API tests pass; live account acceptance remains open. The existing marker covers the account-read implementation only, not the deferred settings-password work.
- [X] T029 [US4] Following deletion GO, implement trusted reauthentication and restricted hard deletion in `apps/api/src/modules/account/deletion.ts`, bind identity to the verified session, require explicit confirmation and never expose privileged credentials; apply the deletion lifecycle in `data-model.md`. Unit/Hono tests pass; disposable-account browser/direct-boundary acceptance remains open.
- [ ] T030 [US4] **Deferred to T062, not passed for Auth Core.** Following email-change GO, implement application-level reauthentication and provider-native dual confirmation in `apps/web/src/features/account/email-change.tsx`, and implement or connect the selected operation in `apps/api/src/modules/account/routes.ts` and `apps/api/src/modules/account/service.ts` as appropriate to `contracts/authentication.md`; apply the lifecycle in `data-model.md`, acknowledge provider bypass and do not promise superseded guarantees.
- [ ] T031 [US4] Implement account display following session GO and add password or deletion controls only after each corresponding GO in `apps/web/src/features/account/account.tsx`; split portions if outcomes differ and never expose a blocked control. Provide accessible feedback; retain pending, failure and unknown outcomes without falsely reporting success. The signed-in settings-password control is deferred to T062; account display, deletion controls, accessibility and safe outcomes remain in Auth Core.
- [ ] T032 [US4] Register the approved account routes in `apps/api/src/app.ts` and `apps/web/src/App.tsx`; run T025–T027 and repeat password, deletion and email acceptance checks in `specs/002-authentication-account-management/quickstart.md` on disposable accounts in the approved hosted development environment. Auth Core retains account-read, deletion, and access-denial acceptance; defer only the settings password/email-change portions to T062.

## Phase 7: User Story 5 — Accessible authentication flows (P2)

**Goal**: Make primary account flows responsive, keyboard-operable and understandable.
**Independent test**: Navigate all implemented flows at 320 and 1440 CSS pixels with keyboard, visible focus, accessible labels and errors, and verify loading/failure states.

- [ ] T033 [P] [US5] Add accessibility and responsive interaction tests for authentication flows in `apps/web/src/features/auth/accessibility.test.tsx`, covering labels, focus, field errors, loading and navigation.
- [ ] T034 [P] [US5] Add account-control accessibility tests in `apps/web/src/features/account/accessibility.test.tsx` for confirmation, cancellation, keyboard and feedback, after the account UI is stable.
- [ ] T035 [US5] Resolve accessibility and responsive findings in `apps/web/src/features/auth/` and `apps/web/src/features/account/`, retaining existing Tailwind and shadcn/Base UI conventions and obtaining owner review of Fatimania's visual direction; run T033–T034 and the 320/1440 keyboard matrix in `specs/002-authentication-account-management/quickstart.md`.

## Phase 8: Polish and cross-cutting verification

Current continuation: settings password change remains NO-GO and unexposed (T028/T031/T032); email change remains unexposed. Callback error parameters have rejection regression tests; the API mutation route mounts only in test mode. Provider-backed dual-confirmation, session/device behavior, authenticated browser flows, full accessibility matrix, and usability results remain open. See `feasibility.md` for evidence.

- [X] T036 Run current workspace lint, typecheck, tests, format check and build; record exact output/counts/warnings in `feasibility.md`. Latest rerun: 68 web / 57 API tests pass; lint, typecheck, `format:check`, and build pass. Web bundle 558.26 kB (>500 kB warning). Re-run at final state.
- [ ] T037 Run local direct and Vite-proxied health checks and any outstanding acceptance cases on identified owned servers; record exact routes, statuses and configuration in `feasibility.md`. Health/transport pass, but authenticated routes still fail/unverified.
- [ ] T038 Conduct the specified moderated usability checks with at least five participants; currently BLOCKED without real participant data. Never infer outcomes.
- [ ] T039 Review FR-001–016, SC-001–008, direct-provider exceptions, privacy and secret handling; record unresolved issues without changing owner checklists.

## Phase 9: Convergence

Phase 9 status: convergence remains unrun; this section records known open work, not a completed Spec Kit convergence workflow. The recovery-revocation boundary harness passed after fixture repairs. The earlier live email callback reproduction remains unresolved by the present evidence: provider redirect observations and component tests are not a repeat of both links through browser/API/provider. Keep email change unexposed. Spec Kit CLI is installed, but its implement command has not run because its documented checklist gate requires owner authorization to proceed with unchecked reviewer criteria.

## Current implementation handoff (2026-12-18)

The owner's instruction authorizes only independently eligible work with recorded GO evidence and explicitly preserves checklist markers. The PowerShell prerequisite script could not run because `pwsh` is unavailable; feature artifacts were inspected directly. The sole reviewer-owned `requirements.md` checklist remains 3 unchecked / 12 total; its markers are unchanged. Continue only with session foundation, routed authentication/recovery, and account read/deletion based on their recorded GO decisions. Settings password change remains NO-GO and unexposed. Email-change remains unexposed: the previous real two-link callback reproduction failed and has not been repeated successfully. Do not count component/provider tests as acceptance. Usability study, full browser matrix, convergence, historical GitGuardian remediation and final acceptance remain open.

Latest full workspace verification on this worktree: tests passed (68 web, 57 API); lint, typecheck, format:check, build, and git diff --check passed. Build retains the >500 kB web chunk warning. These checks do not close the open provider/browser acceptance tasks.

- [ ] T040 [US1,US2] Validate signup, confirmation, sign-in, resend and session routes against the quickstart matrix: generic duplicate/unconfirmed responses, wrong-purpose, replay/expiry, unexpired revoked-token denial, direct Hono boundary, and provider failure.
- [ ] T041 [US3] Complete browser recovery: valid, invalid, expired, consumed and wrong-purpose links; password outcome; prior-session denial at applicable boundaries. Corrected recovery-revocation fixture passed after endpoint/fixture fixes; still require browser success and invalid-case acceptance.
- [ ] T042 [US4] Complete account-read and deletion acceptance: credentials, explicit confirmation, cancellation, cross-user denial, provider/unknown outcomes, hard deletion, prior tokens, and applicable direct-boundary denial. Keep password change unavailable.
- [ ] T043 [US4] **Deferred to T062, not passed for Auth Core.** Complete browser-to-Hono-to-provider email change in both confirmation orders; verify old-address protection, invalid/expired/replayed cases, session/device behavior, redirects and feedback. Keep feature unexposed until acceptance passes.
- [ ] T044 [US5] Complete keyboard/focus/responsive browser matrix for every primary auth/account flow at 320/1440 CSS px; record overflow, keyboard activation, focus, labels/errors/loading/success and owner visual review.
- [ ] T045 Reconcile task markers only against durable evidence and complete FR/SC convergence without altering owner checklists.
- [ ] T046 Conduct usability study with five real participants; do not infer or fabricate outcomes.
- [ ] T047 Complete diff/security/history review, address confirmed credential exposure safely, commit, push, and verify current PR-head CI/GitGuardian; do not rewrite history or suppress CI without approval. GitGuardian synthetic test-password incident 43313364 remains unresolved. A local Vite run exposed a `VITE_SUPABASE_ANON_KEY` value with an `sb_secret_` prefix. Browser variable removed and replaced with local publishable key. Active local signing-key configuration and impact mean owner decision is required before rotation; no hosted change/reset made.

## Phase 10: Convergence

- [ ] T048 [US1] Validate registration, confirmation and resend acceptance; repair provider callback behavior for invalid/replayed/expired/wrong-purpose links if needed, and record observed outcomes per FR-002, US1/AC2–AC5, T014–T017 (partial).
- [ ] T049 [US1,US2,US3] Run the remaining provider-backed signup, confirmation, sign-in, recovery and protected-session acceptance matrix; record only observed evidence and keep blocked cases open per FR-001–007, SC-001–004, T040–T041 (partial).
- [ ] T050 [US4] **Deferred to T062, not passed for Auth Core.** Keep email change unexposed until implementing and verifying the actual browser-to-Hono-to-provider request and callback lifecycle, both link orders, PKCE verifier handling, old-address protection and failure cases per FR-015, SC-008, T030, T043 (partial).
- [ ] T051 [US4] **Deferred to T062, not passed for Auth Core.** Keep settings password change unavailable and document/escalate the unresolved NO-GO provider reauthentication bypass; do not implement or expose it without fresh supported-boundary evidence per FR-014, the settings portions of T025, T028, T031 and T032 (partial).
- [ ] T052 [US4] Complete disposable-account deletion acceptance across browser, Hono and applicable data boundaries, including cancellation, cross-user denial, old-token rejection and unknown outcomes per FR-016, SC-007, T029, T042 (partial).
- [ ] T053 [US5] Complete the real keyboard/focus/responsive matrix for all exposed authentication and account flows at 320 and 1440 CSS pixels, recording evidence without equating component tests with browser acceptance per FR-011–012, NFR-003, SC-005, T033–T035, T044 (partial).
- [ ] T054 [US1–US5] Reconcile functional and success-criterion acceptance against durable evidence; leave the five-participant usability study and any unavailable provider/browser checks explicitly blocked rather than passed per FR-001–016, SC-001–008, T038–T046 (partial).

## Requirement coverage

| Requirement | Implementation | Verification |
| --- | --- | --- |
| FR-001–002 | T003, T015–T016 | T014, T017 |
| FR-003–004 | T012, T020–T021 | T018, T021 |
| FR-005 / NFR-002 | T010–T011, T013 | T005, T019, T021, T011 |
| FR-006 | T023–T024 | T006, T022, T024 |
| FR-007 | T015–T016, T020, T023, T031 | T014, T018, T022, T027 |
| FR-008–009 | T028–T032 | T025–T027, T032 |
| FR-010, FR-013 | T015–T016 | T014, T017, T039 |
| FR-011–012 / NFR-003–005 | T015–T016, T020, T023, T031, T035 | T033–T035, T038 |
| FR-014 | T003, T028, T031 | T006, T025, T032 |
| FR-015 | T003, T030–T031 | T008, T027, T032 |
| FR-016 | T029, T031 | T007, T026, T032 |
| NFR-001, NFR-006 | T001–T004, T010–T012, T029 | T005–T009, T039 |

## Phase 11: UI redesign continuation

The shared authentication design was visually inspected in a real browser at 320x800 and 1440x900. Detailed evidence is recorded in `ui-redesign-evidence.md`. This supplements, but does not replace, the authenticated browser matrix, live provider acceptance, or moderated usability evidence. Preserve all existing reviewer-owned markers and NO-GO capability restrictions.

- [X] T055 [US5] Establish reusable Fatimania authentication design tokens, branded campus layout, and polished responsive sign-in, registration, confirmation, recovery and account-read/deletion screens while preserving authentication behavior and blocked capabilities. Verified at 320/1440 and by workspace tests.
- [X] T056 [US5] Verify the rendered mobile/desktop shell for horizontal overflow, responsive panel visibility, typography, keyboard traversal and visible focus; refine the mobile eligibility note. Record evidence in `ui-redesign-evidence.md`.
- [ ] T057 [US5] Complete the authenticated account/accessibility matrix: keyboard activation, visible focus and 320/1440 account screen with valid sessions, loading/success/failure, deletion cancellation and outcomes. Existing production-build browser checks verify public auth at 320x800/1440x900 (no overflow, labeled registration fields, 3px focus outline, desktop story visibility) and invalid reset feedback; account component tests cover load/error, labeled confirmation, disabled submit, cancellation and no false success. Authenticated account screen and deletion outcomes remain NOT RUN/BLOCKED pending owner-confirmed hosted project identity and successful API readiness; do not count public browser/component evidence as authenticated acceptance. Test procedure: `hosted-acceptance-plan.md`.
- [X] T058 [US5] Verify production client lifecycle behavior in an isolated browser-like JS runtime. Created the app's standard client and separate signup/recovery clients under jsdom URL with no duplicate-client warnings; signup/recovery storage keys differ. Regression probe confirmed two normal clients sharing the same storage key produce one warning, identifying the SDK diagnostic. Production route smoke emitted no warning; HMR repetitions remain dev-only evidence. No store sharing/suppression change made.
- [X] T059 [US5] Prepare the moderated usability study protocol, five-participant task script, measurable acceptance thresholds, and non-sensitive evidence capture template in `usability-study-protocol.md`; leave all participant results NOT RUN until actual sessions.
- [X] T060 [US5] Apply safe route-level lazy loading to registration, confirmation, and password reset; preserve route behavior. Build emits separate route chunks and browser route rendering tests pass. Entry chunk remains above warning threshold.
- [X] T061 [US2,US3] SUPERSEDED for Feature 002 hosted manual acceptance by the owner's dedicated hosted-development decision. Preserve the original local findings: Supabase CLI 3.6.0 public defaults matched local publishable/secret/JWT keys in memory; the supported `--network-id` bridge and 127.0.0.1 host-binding did not isolate published ports; LAN Auth and Mailpit were reachable. No firewall changes were made; local DB volume remains. Browser secret was removed and local publishable config/build scan checked. Do not use local Supabase for manual acceptance. This status does not mean local isolation passed.

## Current continuation handoff (2026-12-20)

Owner selected a dedicated hosted Supabase development project for all manual Feature 002 acceptance; local Supabase is not the manual acceptance target. T061 is superseded only for hosted acceptance, not passed; preserve local LAN findings. Project-scoped MCP is saved with only `search_docs`, `list_tables`, `list_extensions`, and `list_migrations`; `execute_sql` remains disabled. Endpoint uses ref `daqzqcyaccvawbxonplp`, but no returned metadata has established the hosted project name; owner has stated it is named `fatimania`, and must confirm exact ref/environment before acceptance. Read-only MCP returned no migrations and 40 system/service tables (none in `public`); RLS flags were exposed on those tables (29 enabled, 11 disabled), but no policy predicates or grants were returned and no public app tables were listed. Local repo has no `supabase/migrations/` directory or app-owned SQL policy/grant definitions; Feature 002 uses Auth APIs and Hono token validation, with no Postgres account mirror. No remote database query beyond approved list metadata, no migration/config change, and no Foodcast access. Hosted acceptance awaits owner project identity/environment confirmation. The test plan is `hosted-acceptance-plan.md`. T057 remains open; Settings password change remains NO-GO/unexposed; email change remains unexposed; T038 remains open until five real participant results. No commit, push, or merge.

- Hosted acceptance plan prepared in `hosted-acceptance-plan.md`. It maps registration/confirmation, sign-in, recovery, both email-change confirmation orders, API authorization, applicable direct RLS boundaries, and authenticated accessibility/T057 to synthetic test cases, negative cases, evidence, and release gates. No hosted configuration or database changes are proposed absent exact project identity and observed schema.

- 2026-12-20 hosted-connection check: a temporary `fatimania-supabase` OAuth server (read-only account/docs scope) identified `daqzqcyaccvawbxonplp` as named `Fatimania`. A project-scoped read-only OAuth setup reached the Supabase authorization/tool-discovery flow (tables, extensions, migrations, SQL), but CLI confirmation was interrupted before persistence; verified current `hermes mcp list` and `get` show no configured server. No schema, migration, rows, project settings, credentials, or costs were queried. Foodcast refs were not selected or used. This is not evidence that project is named `fatimania-dev`.

- 2026-12-20 GitGuardian: the inspected `email-link.test.tsx` at `c7e29de` is a test file containing synthetic password inputs, callback codes/tokens and test email; it remains test code at `HEAD` (`460e126`). Source/history inspection found no evidence these are live credentials, but did not establish the scanner's matched occurrence validity; GitGuardian dashboard was not accessed. This supports a test-only classification but does not justify resolving the provider incident without owner review. Historical occurrence remains in an ancestor commit; do not rewrite history/force-push without explicit authorization. Keep the CI check failing until owner classifies incident 43313364 in the dashboard as a test credential/false positive, or requests vendor clarification. Rotate/revoke only if the vendor evidence establishes a real credential. No credential strings were accessed or printed.

## Owner-approved usability deferral (2026-12-19)

T038 and T046 remain unchecked: deferred, not run. Perform the study after the website is complete and before admitting real users. It is not an internal Auth Core merge prerequisite; all retained technical gates and T054 technical convergence remain required. T059 covers protocol preparation only. This supersedes earlier references to the study as a development blocker.

## Owner-approved Auth Core scope and follow-up

Only signed-in settings password and email change are deferred, not passed. Keep the existing task markers and historical feasibility records. The remaining acceptance includes live hosted registration/resend/confirmation, sign-in, recovery, Hono and applicable direct-boundary authorization, and actual app-initiated hard deletion (T024, T037, T040–T042, T048–T049, T052); exposed-flow browser accessibility and owner visual review (T033–T035, T044, T053, T057); and security/history review, convergence and exact merge-candidate CI (T036, T039, T045, T047, T054). Reuse valid evidence where it still applies; record each unverified case, not a substituted pass.

On source `0022cf2681cfe63ec0a264b46e65cadea6882efd`, the [Quality checks](https://github.com/Kendot1/fatimania/actions/runs/50582859749) passed all five jobs (117 web and 57 API tests), and [Synthetic auth browser](https://github.com/Kendot1/fatimania/actions/runs/50582859774) passed all 10 Chromium cases. The latter uses loopback fixtures, not the hosted provider. Keep the hosted evidence gaps open and recheck CI on the actual merge candidate.

- [ ] T062 [US4] Required before full Feature 002 acceptance or real-user release: complete and review the settings-only portions of T025, T027–T028, T031–T032, plus T030, T043, T050 and T051. For password change, require supported native reauthentication and correct session retention/revocation. For email change, require application reauthentication, both native confirmation orders and security, session and accessibility acceptance. Keep both controls and ordinary application routes unexposed until supported and accepted. Complete their deferred FR-008, FR-014/015, SC-007/008 and US4 checks; record them separately from Auth Core.

An internal Auth Core merge does not complete Feature 002, clear Feature 003's prerequisite for accepted Feature 002, or authorize deployment or real-user access. A different dependent-feature decision requires separate owner review.

## Dependencies and execution order

Task review and authorization have been granted for the initial local feasibility phase; report its decisions before dependent production work. Setup T001–T003 precedes the local feasibility harness T004 and its tests T005–T008; T009 records four separate decisions. Session GO precedes T010–T013. Each production capability also requires its own relevant GO: recovery for US3; password change, deletion and email change for their respective US4 tasks. Unaffected work must not expose a blocked capability. US1 can be tested with a disposable provider account; US2 depends on shared auth infrastructure; US3 can use an independently provisioned confirmed account; US4 depends on shared session/account infrastructure; US5 checks the implemented story interfaces. A full story is not complete when any mandatory check is blocked.

Sequence shared writes: `apps/web/src/App.tsx` is owned serially by T013, T017, T021, T024 and T032; `apps/api/src/app.ts` by T013 then T032; account `routes.ts` and `service.ts` by T028 then T030; `feasibility.md` updates are serialized. T035 edits feature directories only after corresponding story work is complete. No deployment or remote reset is authorized.

## Parallel examples

After the relevant prerequisites and with separate files: US1 T014 may run alongside other story test-writing; US2 T018 and T019 can run together; US3 T022 can run alongside independent story test-writing; US4 T025–T027 can run together; US5 T033 and T034 can run together after the relevant interfaces are stable. The local feasibility tests T005–T008 are intentionally serialized unless isolated environments and independent resources are verified.

## Implementation strategy

The task list was reviewed and the initial local feasibility phase authorized. Complete and report the go/no-go before dependent production work; build the shared authorization boundary only after the session GO. An initial increment is US1 with independently tested registration and confirmation, but it is not a complete authentication release: US2–US5 and all mandatory security and acceptance checks remain necessary for Feature 002. Deliver further stories in dependency order, re-running actual boundary tests; do not equate a blocked check, a feasibility prototype or a partial MVP with feature acceptance.
