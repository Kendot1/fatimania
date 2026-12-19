---
description: "Test-first implementation tasks and acceptance matrix for Feature 003"
---

# Tasks: OLFU School Mailbox Eligibility and Private Profiles

**Input**: [Specification](spec.md), [implementation plan](plan.md), and the ratified [constitution](../../.specify/memory/constitution.md).

**Status**: Proposed for owner review. No implementation, acceptance run, hosted change, or rollout is authorized or recorded by this document.

**Prerequisites**: Feature 002 must be accepted and merged. Automated checks alone do not establish its acceptance. The owner must review the 003 spec, plan, API/data contracts and this matrix, and mandatory isolated feasibility must pass before product implementation.

**Test order**: Add the relevant test first and record an expected RED for missing behavior, not for an environment failure. Make the smallest approved change, record GREEN, and rerun related regression checks. Do not weaken a denial to make a test pass.

**Safety**: Use synthetic identities, mailboxes and profiles only. The real domain allowlist stays empty and real discovery stays disabled. Participation requires **all three**: a confirmed effective school mailbox on the exact normalized allowlist, a separate active operator-issued invite, and affirmative adult self-attestation. Email is not proof of enrollment, campus, or age. Do not test against production, hosted services, or the existing LAN-exposed local stack.

Paths below are proposed within the approved modules. `[P]` means parallel work on distinct files after shared contracts are agreed.

## Phase 1: Design, test setup and mandatory feasibility

- [ ] T001 [P] Confirm 003 starts from the accepted and merged 002 base; record the base SHA, 002 acceptance and unchanged auth/security boundaries in `specs/003-student-eligibility-profiles/quickstart.md`.
- [ ] T002 [P] Draft `specs/003-student-eligibility-profiles/data-model.md` and `contracts/`: status and own draft on `GET /api/v1/profile/me`, other profile/consent routes, bounded directory response and campus query, three independent eligibility inputs, explicit data permissions, consent revision and transition rules, exact fields and safe denials. Resolve Spec Kit analysis findings and obtain explicit owner review of these contracts, spec, plan and acceptance matrix before T003 or implementation.
- [ ] T003 After T001–T002, complete the **pre-implementation GO/NO-GO** using only an approved isolated disposable Auth/API/PostgreSQL environment with the T004 fixture design. Record exact environment, commands, synthetic override, observed results and cleanup in `specs/003-student-eligibility-profiles/quickstart.md`. Demonstrate live caller checks and independent RLS/direct-data denials, including an earlier still-unexpired session after revocation, cross-owner denial and the permitted owner actions after eligibility loss. Verify effective versus pending mailbox state, all three participation inputs, authoritative consent invalidation on revision change and loss/regain **without an intervening read**. Verify disablement and fresh consent. If unavailable, inconclusive or failed, mark BLOCKED/NO-GO; keep affected paths closed and do not start product implementation against an unproven assumption. No substitution of mocks, hosted services, or incumbent listeners for this gate.
- [ ] T004 Define reusable synthetic fixtures in `supabase/tests/student-eligibility-profiles.sql` and `apps/api/src/modules/profiles/eligibility.test.ts`: anonymous/invalid/revoked session; each of mailbox, invite and affirmative attestation independently present/absent; explicit negative attestation with valid mailbox and invite; missing/expired/revoked invite; pending candidate with an unqualified current mailbox and with a currently qualified effective mailbox; eligible viewer/targets from two campuses; private/opted-in/deleted target. Fixtures must not carry real evidence or personal data.

## Phase 2: US1 (P1) — Know your school-mailbox status and participation access

**Independent check**: A signed-in synthetic user sees their own distinct mailbox, invite and attestation states. All three are required for eligibility; ordinary auth remains unchanged.

- [ ] T005 [P] [US1] Write table-driven `apps/api/src/modules/profiles/eligibility.test.ts` cases for every mailbox × active invite × affirmative attestation combination, including absent and negative attestation with both other inputs valid. Use trusted, live, effective confirmed provider email and an exact normalized synthetic allowlist; test empty/malformed config, missing/unconfirmed/wrong-domain current email and unavailable provider. A pending address never qualifies. A still-confirmed old effective address continues under 002 until the pending change actually takes effect, subject to current policy. Test allowed-to-allowed effective change, allowed-to-disallowed change and policy revision independently; do not reuse old consent.
- [ ] T006 [P] [US1] Write `apps/api/src/modules/profiles/eligibility-routes.test.ts` cases on `GET /api/v1/profile/me` for own status with absent/existing draft, anonymous/invalid/expired/revoked caller, identity bound to current session, client-provided eligibility ignored/rejected and safe failure. Verify refreshed effective status after provider mailbox, invite, attestation or policy revision without leaking evidence or another account’s data.
- [ ] T007 [P] [US1] Write role-aware `supabase/tests/student-eligibility-profiles.sql` cases proving general clients cannot issue/renew/revoke their grant, assert owner identity, or read restricted grant/verification rows. An approved attestation action can only record the current user’s own response, never create or re-activate an invite. Operator/fixture actions are separately authorized.
- [ ] T008 [P] [US1] Write `apps/web/src/features/profiles/eligibility-status.test.tsx` cases for separate mailbox, invite and attestation states, especially active invite + confirmed mailbox with attestation absent/negative; no eligibility in either case. Check effective versus pending address feedback, loading, retry/auth expiry, keyboard labels, and copy without enrollment, age-verification, or university-endorsement claims.
- [ ] T009 [US1] Add the approved minimal restricted invite and attestation storage and grants under `supabase/migrations/` only after the feasibility GO. Preserve default denial and no self-grant, school records, institutional integration, or date-of-birth collection.
- [ ] T010 [US1] Implement eligibility as an internal component in `apps/api/src/modules/profiles/` and return status with the optional owner draft on `GET /api/v1/profile/me`. No separate status endpoint in scope. Keep the real allowlist empty, source mailbox and participation decisions independently, and do not rely on client, profile or stale claims.
- [ ] T011 [US1] Wire status into `apps/web/src/features/profiles/` and validate T005–T008 and M01–M04. Do not condition ordinary sign-in, recovery or account access on participation.

## Phase 3: US2 (P1) — Manage a private profile

**Independent check**: An eligible signed-in owner creates/edits one private profile. With a live session after eligibility loss, they can still read, preview, unpublish and delete their draft, but cannot edit or opt in. Other users cannot retrieve owner-only content.

- [ ] T012 [P] [US2] Write `apps/api/src/modules/profiles/routes.test.ts` against `GET/PUT/DELETE /api/v1/profile/me` and `PUT /api/v1/profile/me/discoverability`. Test owner-only operations, absent profile, one supported self-reported campus, alias lengths 0/1/50/51, 0/10/11 skills, skill lengths 0/1/32/33, duplicate skills under reviewed normalization, optional plain-text bio absent or at 280/281, unexpected/private write fields and attempts to assert identity/grant/consent through profile input. Invalid input does not partially write or alter visibility. Verify owner action distinctions after a gate is lost and no owner access with invalid session.
- [ ] T013 [P] [US2] Extend `supabase/tests/student-eligibility-profiles.sql` with fresh-schema constraints, owner-private operations, initially hidden creation, unauthorized direct access denial, profile deletion leaving Auth and invitation intact, and confirmed account deletion removing dependent profile/skills/consent/grant without affecting a second user.
- [ ] T014 [P] [US2] Write `apps/web/src/features/profiles/profile.test.tsx` cases for create/edit/save/cancel, exact private preview, accessible field errors, empty/loading/error state, deletion confirm/cancel, and account switch without replaying old private data. Preview never includes bio/contact/email/ID or acts as publication.
- [ ] T015 [US2] Add approved profile schema, constraints and default-deny RLS under `supabase/migrations/`. Separate owner-only fields from the alias/campus/skills projection and initialize visibility off.
- [ ] T016 [US2] Implement owner profile routes/service/repository under `apps/api/src/modules/profiles/` using identity from validated sessions, caller-scoped operations and strict input/explicit output. No broad service-key bypass.
- [ ] T017 [US2] Implement owner and preview UI under `apps/web/src/features/profiles/`; validate T012–T014 and M05–M07. Saving or previewing is not consent.

## Phase 4: US3 (P2) — Explicit opt-in and bounded cross-campus discovery

**Independent check**: An eligible synthetic viewer need not publish to see an eligible opted-in target across campuses. An unqualified, hidden or deleted target stays absent. Consent for an older eligibility or shared-profile revision cannot publish current data.

- [ ] T018 [P] [US3] Write `apps/api/src/modules/profiles/discovery-routes.test.ts` for a bounded `GET /api/v1/directory/profiles` list with All campuses default and only the approved campus filter. Verify valid filter narrows eligible results, unknown/unapproved query and unsupported campus handled safely, no text search or detail routes, independent viewer and target eligibility, no viewer opt-in requirement, and exact alias/campus/skills output. Include consent with current, changed and stale eligibility/shared-field revision, opt-out, no hidden-result existence signals, and loss of any prerequisite or the caller session while a request is in flight.
- [ ] T019 [P] [US3] Extend `supabase/tests/student-eligibility-profiles.sql` and isolated direct-boundary tests for approved grants/RLS/view or function scope, opt-out, revocation/expiry, withdrawn attestation, confirmed effective mailbox and policy changes, changed eligibility/consent revision, stale sessions and profile/account deletion. Prove fresh opt-in after an eligibility lapse/regain **with no intervening application, API or directory read**. Verify a changed effective confirmed mailbox invalidates consent even when the new domain also qualifies; a pending candidate alone is not an effective change. Prove shared alias, campus or skills edits suspend published visibility until fresh preview and opt-in, but a bio-only change preserves consent when no other gate/revision changes.
- [ ] T020 [P] [US3] Write `apps/web/src/features/profiles/discovery.test.tsx` with default off, private preview → separate explicit opt-in, withdrawal, cross-campus list and filter, safe loading/empty/error state, keyboard operation and invalidation on loss or account switch. Exercise stale, lost or unknown enable replies: never claim publication until authoritative server state is rechecked. Require new preview/opt-in after effective shared-field change; confirm bio-only change does not publish or interrupt valid consent.
- [ ] T021 [US3] Implement consent transition and directory as internal components of `apps/api/src/modules/profiles/`, with approved caller-bound projection and policies in `supabase/migrations/`. Recheck live authority on both sides, bind consent to current authoritative eligibility and approved shared-field revision, validate the bounded campus-only list, and keep synthetic access isolated. Never enable live access with the empty real allowlist.
- [ ] T022 [US3] Wire consent and directory UI in `apps/web/src/features/profiles/`; validate T018–T020 and M08–M10/M13. A stale enable reply, prior visibility flag or shared edit is not a fresh opt-in.

## Phase 5: Verification, usability and merge gates

- [ ] T023 From a fresh working copy, run documented Node/pnpm versions, `pnpm install --frozen-lockfile`, `pnpm run lint`, `pnpm run typecheck`, `pnpm run test`, `pnpm run format:check`, `pnpm run build` and `git diff --check`. Use CI-equivalent synthetic public build config as needed. Record versions, SHA, individual exit results and warnings. App Vitest is not DB-policy evidence.
- [ ] T024 Run M01–M13 through the approved isolated QA setup after fresh migrations; verify relevant real caller roles via exposed data boundaries, actual browser and API entry points, direct and proxied health, no hosted writes, and fixture/process cleanup. Rerun feasibility-critical checks against the integrated release candidate; evidence from a prototype alone is not enough.
- [ ] T025 **SC-003 synthetic usability evidence (required before merge).** Obtain separate owner approval of the study and recruitment/consent; then use an isolated build and entirely fictional accounts/profiles. At least four of five participants must complete save, preview and opt-out unaided **and** correctly explain the audience. Record keyboard, mobile and desktop findings, test version and de-identified counts in `specs/003-student-eligibility-profiles/usability-evidence.md`. If not run, not approved or below threshold, mark BLOCKED/FAIL and do not merge. This is not a real-user pilot or a rollout.
- [ ] T026 Independently review final diff and evidence against the owner-approved spec, contracts, constitution and matrix. Require product/accessibility and API/database review, M01–M13, SC-003 and protected-branch CI/reviews on the exact candidate; document dispositions and rerun failed checks. No merge while any required proof is missing or failed, and no bypass of required reviews/checks.
- [ ] T027 Verify disabled-by-default rollout config and document separate future release prerequisites. No hosted verification, schema/config mutation or real discovery rollout is part of this slice. Before any later real access, confirm exact domains/target, invitation and adult attestation operations, reporting/blocking, moderation, privacy/retention and explicit rollout approval.

## Mandatory synthetic local acceptance

For each case record PASS, FAIL, BLOCKED or NOT RUN, candidate SHA, environment, fixture role, expected and observed result, and any cleanup. Tests use only synthetic data and publish no credentials, tokens, email contents or private records.

| ID | Scenario and layer | Pass condition |
| --- | --- | --- |
| M01 | Auth regression (web/API) | Existing signup/confirmation, sign-in, session restore, sign-out, recovery and account access retain 002 behavior independent of participation. No relaxation of 002 access or acceptance gates. |
| M02 | Effective school mailbox (service/API) | Confirmed effective address at an exact normalized configured test domain qualifies as mailbox evidence. Empty/malformed config, wrong domain, unmatched subdomain, missing/unconfirmed current email and unavailable trusted validation do not. Pending candidate never counts. A still-confirmed and allowed effective old address remains the basis until change completion or current policy disqualifies it. |
| M03 | Independent participation checks (API/DB/UI) | Confirmed effective school mailbox **and** active operator invite **and** affirmative adult attestation are all present. Valid mailbox + valid invite with missing/negative attestation is denied, as is each other missing prerequisite. Cannot self-issue grant or assert eligibility; invalid or mismatched live sessions disclose no status, profile, or existence. |
| M04 | Status and transition (browser/API) | Own status and optional draft share `GET /api/v1/profile/me`. UI distinguishes mailbox, invite and attestation with clear pending/unavailable states and no enrollment assertion. Pending candidate never changes eligibility by itself. Effective mailbox, invite/attestation or applicable policy changes affect the live decision and cannot reuse stale consent. No private evidence in responses or logs. |
| M05 | Profile lifecycle and validation (browser/API/DB) | Eligible owner creates/edits validated profile initially off; live owner after eligibility loss may read/preview/unpublish/delete, not edit/opt in. Bounds and duplicate rejection match FR-004; invalid saves leave state unchanged. Preview and cancel do not publish. Profile deletion preserves Auth/invite; confirmed account deletion removes dependent data. |
| M06 | Owner scope and projection (API/DB) | Actual caller roles and data permissions prevent anonymous/non-owner access, grant edits and private leaks. Authorized directory content is only alias/campus/skills; no raw records, evidence, or bio. |
| M07 | Profile accessibility/resilience (browser) | At 320 and 1440 CSS px profile edit, preview and deletion work without horizontal overflow. Keyboard controls, focus, labels and pending/empty/validation/failure states are usable. No last-user data on account switch or expiry. |
| M08 | Cross-campus directory (browser/API/DB) | Both viewer and target independently eligible; each returned target opted in. An eligible viewer not published may browse. Bounded All campuses list spans campuses; approved filter only narrows results. No text search, detail route, unauthorized/hidden result, or private field. |
| M09 | Withdrawal and revision (browser/API/DB) | Opt-out, loss of **any** prerequisite, deletion, applicable policy/grant revision or changed effective mailbox invalidates old visibility/consent on next read. Verify allowed-to-allowed effective mailbox replacement also needs fresh consent. Show that prior consent does not become valid after a lapse/regain even when nobody read during the lapse. Stale UI or earlier session cannot restore publication; a pending candidate is not an effective mailbox change. |
| M10 | Dependency/unknown-result handling (browser/API/DB) | Provider or data outage, expired/revoked session, or invalid request fail safely without cross-user cache, partial writes or raw diagnostics. Stale, lost or unknown enable replies never imply publication; re-read authoritative current state. Directory filter/actions are keyboard-operable at both widths. |
| M11 | Fresh setup (terminal/API/DB) | Clean install, migrations on disposable empty database, direct/proxy health, independent RLS checks and all workspace checks report results and cleanup. No dependence on incumbent service state. |
| M12 | Disabled real access and review | Real allowlist empty; real discovery off. Synthetic overrides stay isolated. Required review and CI cover the exact candidate; SC-003 evidence is present independently, not inferred from browser automation. |
| M13 | Edit while published (browser/API/DB) | Each effective shared alias/campus/skills change suspends visibility until the owner sees a fresh matching preview and explicitly opts in. Old preview/consent revision cannot republish. Private bio-only edit preserves a currently valid consent without changing the directory projection. |

### Requirements-to-evidence map

| Requirements | Acceptance evidence |
| --- | --- |
| FR-001 | M01/M11 |
| FR-002, FR-003 | M02–M04/M09; UX-01 |
| FR-004, FR-008 | M05–M07/M10; UX-02/05/06/08 |
| FR-005–FR-007 | M05/M08–M10/M13; UX-02–06 |
| NFR-001 | T003/M03/M06/M08–M11 |
| NFR-002 | M04/M07/M10; UX-07/08 |
| NFR-003 | T003/T023–T027/M11–M12 |
| SC-001, SC-002 | M02–M06/M08–M10/M13 |
| SC-003 | T025 usability evidence; UX-07/08 supplement but do not substitute for the measured study |

## Dependencies and execution order

002 acceptance and merge → owner-reviewed contracts and Spec Kit analysis → synthetic fixture design and isolated live RLS/consent feasibility GO → US1 → US2 → US3 → clean integration checks, synthetic SC-003 usability and independent review → required CI and merge gate. Distinct test files can be prepared in parallel after contract review and feasibility; use a single owner for shared migration/policy edits. Hosted work, real profile discovery and real rollout remain out of scope.
