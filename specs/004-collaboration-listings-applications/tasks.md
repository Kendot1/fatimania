# Tasks: Collaboration Listings and Private Applications

**Inputs**: [spec](spec.md), [plan](plan.md), [API](contracts/project-api.md), [data model](data-model.md).
**Status**: Planning only. All items below are open. PR #6’s existing prototype is separate synthetic evidence, not completion of these checks. `[P]` means independent work on disjoint files, within the project’s two-worker limit.

## Phase 1: Review and foundation

- [ ] T001 Verify the exact accepted baseline and obtain review of the spec, contracts, tasks and analysis. Record the real Feature 003 Auth/participation and T003 decision; Auth Core’s merge alone does not satisfy it. Review the 005 target/role contract and keep report/appeal ownership and real retention open.
- [ ] T002 [P] Prepare fictional campuses, accounts and permissions for owner, applicant, unrelated member/reviewer, denied or revoked actor and unaffected control. Specify an isolated API/data test origin, teardown and redacted evidence record; no live accounts or keys.
- [ ] T003 Complete the **authority GO/NO-GO** in an approved disposable environment. Exercise actual live caller/participation and direct-data safety, invalidation despite no intervening read, Feature 005’s canonical pair witness and agreement with listing/place-of-write checks. Prove that current facts can be fenced; record the exact source, results and limits. If unproved/offline, no product wiring or provider workaround. Independent fixture planning may continue.
- [ ] T004 After GO, add the minimal reviewed versioned storage, constraints, default-deny policies and user-scoped operations in `supabase/` for agreed synthetic integration. Define safe migration abort/rollback and deletion compatibility. Verify no raw/direct authorization bypass and no extra schemas/surfaces exposed. Keep activation off.

## Phase 2: US1 — publish, browse and close

- [ ] T005 [US1] Add API and data acceptance cases AC-01, AC-02, AC-04 and AC-05 for publication, campus filtering, exact owner-only read, scope and close. Add an unaffected listing as a control.
- [ ] T006 [US1] Implement the guarded publication, bounded discovery, owned lookup/continuation and terminal close in `apps/api/src/modules/projects/`. Bind one publish intent to its current owner and original normalized fields; use the established auth/data interfaces.
- [ ] T007 [P] [US1] Implement the browser entry, publish confirmation, campus filter and owner management with existing UI primitives under `apps/web/src/features/projects/` against the reviewed contract. Keep fixture rendering separate until actual API proof; verify current state honestly after refresh.

## Phase 3: US2 — submit, read privately and withdraw

- [ ] T008 [US2] Add real API/data acceptance cases AC-03, AC-04, AC-05 and AC-08: exact applicant/owner roles, no role bypass, one receipt, irreversible withdrawal, and no changes to unrelated projects.
- [ ] T009 [US2] Implement actor-bound insert/readback, private owner inbox, own read and terminal withdrawal under the shared authorization/transaction rules. Do not add applicant identifiers, acceptance decisions, messages, contact fields or a historical archive.
- [ ] T010 [P] [US2] Implement confirm-interest, own receipt, owner inbox and withdraw controls against the reviewed API; show only confirmed current state. Keep applicant and owner views separate and clear stale data after identity/route changes.

## Phase 4: US3 — negative and resilience checks

- [ ] T011 [US3] Exercise the real write transaction and affected authority changes with isolated ordinary roles. Coordinate deterministic two-request publish/apply races and close/block/withdraw/revocation orderings; test no-read loss/regain. Record actual stored rows and effect ordering; no inference from the fixture Map.
- [ ] T012 [US3] Complete API and applicable data denial/reconciliation cases AC-06 through AC-10 and AC-12. Test known hidden vs missing, unavailable vs empty, absence of stale/partial records, receipt suppression and live owner escape controls. Record dropped replies honestly; no automatic write retry.
- [ ] T013 [US3] Exercise AC-11 through actual browser entry points at narrow and wide viewports with synthetic fixtures and normal roles. Capture sanitized keyboard, focus, label, reflow and announcements evidence for success, validation, denial and uncertain outcomes.
- [ ] T014 Record exact candidate lint/typecheck/test/build/format and CI results plus an independent review. Recheck the constitution, accepted 003/005 contract revisions, and AC-01–AC-13 evidence; no tests claimed from another revision that changed relevant semantics.
- [ ] T015 Verify turn-off/rollback and synthetic cleanup, and record remaining operational, retention and moderation decisions. No activation, student cohort, participant study or deployment through this task.

## Acceptance matrix

| Case | Boundary and evidence |
| --- | --- |
| **AC-01 — Publish and reconcile** | Real Hono/data and browser: eligible owner confirms exact title/campus and audience. One authorized row and same exact owned result after reload. Same normalized request returns existing; changed input with same caller/ref yields 409; unpublished inputs are never visible to another member. Separately, delay the first delivery of an unused publish reference. Change the audience rule after confirmation, keeping title, campus, owner and current posting permission unchanged: the old request must create no listing. A fresh confirmation after reviewing the new rule may create one listing if otherwise authorized. For a fixed-rule design, show that no pending first write can cross a material rule change. |
| **AC-02 — Discovery and filter** | Real Hono/data and browser: eligible synthetic viewer without a published profile sees approved open cards only. Exact campus narrows. Invalid or duplicate filter fails; real empty is distinct from unavailable. Capped projection exposes no hidden count, owner/contact data or reason. |
| **AC-03 — Submission and private reads** | Real Hono/data and browser: a permitted peer explicitly applies; applicant own receipt and exact owner inbox agree. Unrelated member/reviewer, applicant requesting inbox, owner seeking another project’s inbox and owner trying their own application are denied; payload has only expected fields. |
| **AC-04 — Terminal self-protection** | Real Hono/data: independently live owner closes only their own listing; live applicant withdraws only their receipt even after known participation loss, closure or pair withholding. The owner/applicant can reconcile only their own terminal action. Repeat yields 204 without further state changes. No renewal, reapplication, stale active view, new application on closure, or withdrawn/closed archive for the other party. An unrelated control is unchanged; unauthorized or unverified callers cannot mutate. |
| **AC-05 — Invalid input and no writes** | Real Hono/data: confirm false/missing, unsupported campus, duplicate query, malformed reference, wrong-owner continuation, unexpected contact/role/member field, and conflicting publish-key reuse cannot mutate or disclose data. Plain long representative title renders as text, not a link or markup. |
| **AC-06 — Known denials** | Real API and applicable data interface with ordinary actors: signed out/invalid/revoked (including still-unexpired fixture session), absent participation, missing/closed listing, current reciprocal block, withheld receipt, and wrong owner/applicant. Known excluded and missing target projections match; no evidence, block direction, reason or existence leak. |
| **AC-07 — Authority or response unknown** | Real Hono/data and browser: unavailable required authority and a lost acknowledgement for publish, close, apply and withdrawal. Withhold stale/partial data and show unreconciled until an authorized exact read or acknowledged action proves the result. Missing visible record alone never confirms close/withdrawal. No blind retries or stale success after identity change. |
| **AC-08 — Concurrent commit** | Real disposable database: close/block wins first → no later insert; allowed apply wins first → one stored row, then withheld on fresh reads where required. Parallel same publish-ref/applicant-project requests yield one row each and the same eligible replay result. Withdraw or invalidation cannot be undone by a duplicate, delayed read or retry. Prove the actual ordering and preserve controls. |
| **AC-09 — Continuity** | Real authority/data: owner eligibility lapse/regain, applicant eligibility lapse/regain, and block→unblock, with no intervening read. For publication use a separate eligible viewer’s first discovery read; for receipt cases keep the listing open and verify the normally permitted applicant’s own read and owner inbox, using separate trials for the first post-lapse read. A previously permitted item stays withheld after scalar recovery; keep an unaffected control visible. |
| **AC-10 — 005 interop** | Approved isolated authority check: the live eligible viewer’s current open `ProjectRef` resolves internally to exactly that immutable owner; guessed/stale/hidden/nonvisible targets and alias/account/applicant identifiers are not accepted. Verify correct pair effect and no private reason/owner ID in 004; no report/block endpoint is added here. |
| **AC-11 — Keyboard/mobile** | Actual browser at 320×800 and 1440×900 CSS pixels. Tab/Shift+Tab, native button activation, predictable focus after navigation/confirm/cancel, labelled controls and visible status/error announcements. Test long text, pending/empty/unavailable and unreconciled state, no page overflow, and no old private data after switching identity or route. |
| **AC-12 — Data interface and cleanup** | Actual disposable API/DB: ordinary roles cannot read raw/linked authorities or bypass write rules; any permitted direct operation gives the same scoped projection and effect. Test validated ownership and data boundaries, then fixture cleanup/account-delete compatibility without disturbing an unrelated control. |
| **AC-13 — Independent promotion review** | Exact API, data and UI evidence linked to candidate, checks passing, unchanged safety gates and default-off activation verified; retain blocked/not-run label for operational and release work. No delegation of approval to a script or real-user test. |

## Traceability and dependencies

| Requirement | Acceptance cases |
| --- | --- |
| FR-001, NFR-001 | AC-02, AC-03, AC-04, AC-06, AC-08, AC-09, AC-12 |
| FR-002, FR-003 | AC-01, AC-02, AC-05, AC-07, AC-08 |
| FR-004, FR-007 | AC-04, AC-06, AC-07, AC-08 |
| FR-005, FR-006 | AC-03, AC-05, AC-06, AC-08, AC-12 |
| FR-008, FR-009 | AC-06, AC-08, AC-09, AC-10, AC-12 |
| FR-010, NFR-002 | AC-02, AC-07, AC-11 |
| FR-011, NFR-003 | AC-03, AC-05, AC-10, AC-12, AC-13 |
| SC-001, SC-002, SC-003, SC-004 | AC-01–04; AC-05–06/09–10/12; AC-07–08; AC-11 respectively |

T001/T002 → T003 GO → T004 → US1 → US2 → US3 → independent exact-candidate acceptance. Contract fixture work and separate front-end assembly can proceed in parallel when reviewed, not by substituting mocks for T003. No other team should edit the same source or policy; no real release or participant admission is granted here.
