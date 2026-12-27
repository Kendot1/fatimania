# Implementation Plan: Collaboration Listings and Private Applications

**Spec**: [spec.md](spec.md) | **Status**: Draft; no product wiring authorized by this document.
**Planning baseline**: Draft PR #6 at `e5dcc376fe2235b64284aa4b908945358a36f619` over main `999f59f60eeac490b0a4a62fd059154a242bcd33`. Cross-checked [003 contract](https://github.com/Kendot1/fatimania/blob/f80f8585c7193bc12c25017ef61758e9680e097c/specs/003-student-eligibility-profiles/contracts/profile-api.md) and [005 privacy proposal](https://github.com/Kendot1/fatimania/blob/fa7ccab4bd5a7aa794c04ff551e102acf7a7cc8f/specs/005-reporting-blocking-moderation/privacy-boundary-prototype.md). Both are separate drafts, not integration clearance.

## Summary and technical context

Add a small project module and UI using the existing React/Vite SPA, React Router, one Hono/Node API, strict TypeScript and Zod, and PostgreSQL/Supabase user-scoped authorization. Node 24 and pinned pnpm 10.25.0. Use existing UI primitives and test tools (Vitest, Hono requests, disposable API/data checks, real browser through the normal route). No new dependencies, services, realtime, identity system, queues, or separate moderation subsystem.

The [prototype](private-applications-prototype.md) proved eight fixture API cases; the isolated baseline API suite passed 65 tests. It is not a substitute for the new routes, real persistence, eligibility/consent transitions, RLS or browser checks. The draft [API contract](contracts/project-api.md), [data model](data-model.md), and [tasks and acceptance matrix](tasks.md) govern the proposed implementation.

## Constitution check

| Principle | Plan and gate |
| --- | --- |
| Evidence-based scope | One text listing, campus-only discovery and a private receipt, plus terminal self-protection controls. No claims of institutional access or improved matchmaking without evidence. |
| Privacy, consent and safety | Exact publication audience; applicant’s separate explicit decision; no copied profile or contact data. Feature 003 profile opt-in and ordinary Auth remain independent. Feature 005 effects apply, without duplicating reporting or roles. |
| Server and data authorization | Prove live caller binding, two-party authority, private moderation data and bound transactional decisions. Keep any unproved surface off; do not add routine privileged access. |
| Accessibility and resilience | Verify actual keyboard operation, narrow/wide reflow, success/error/pending/unreconciled states and session/route changes. |
| Verified and maintainable | Use synthetic roles only, focused tests for safe and denied outcomes, migration review, exact candidate quality checks and independent review. No compliance or completion inferred from a fixture pass. |

## Phase 0: Review and GO/NO-GO

- Review the spec, contracts and task mapping before implementation. Preserve Feature 003’s exact T001–T003 dependency, including its adopted Auth acceptance decision, live-session and independent direct-data denials, and durable eligibility transition proof. The Auth Core merge alone does not satisfy those gates, and held account settings are not prerequisites to be bypassed.
- In an authorized isolated environment, prove an existing participation interface can provide current decision and durable revision for both members without exposing their evidence. Prove the Feature 005 interface can provide an authoritative project decision and reciprocal pair decision with durable transitions, even across block → unblock with no read. Confirm live authority at the API and scoped data interface. If an external fact cannot safely be fenced with the operation, record why and keep the surface closed; a mock or last-known scalar is not a fallback.
- Use the proposed common project/pair transaction fence agreed with the 005 planner; technical feasibility is still unproved. Only a currently permitted open listing may resolve to its immutable owner for an authorized later report/block action. A project reference cannot authorize the action, obtain account IDs, target an applicant, or bypass an unresolved pair. No new report or block route in 004.
- Confirm irreversible owner close and applicant withdrawal are own-only, idempotent, and still available after known participation loss, without broadening read access. Record how exact own-state checks reconcile failure without guessing.
- Record GO, BLOCKED or NOT RUN with exact revision, command, fixtures and cleanup. Independent contract and UI fixture work may continue while blocked, but no product routes or tables may rely on unproven authority.

## Implementation after the gates

| Phase | Deliverable and verification |
| --- | --- |
| 1. Server foundation | Add only the reviewed project/receipt storage and access rules, guarded off by default. Put route validation and explicit projections in `apps/api/src/modules/projects/`; use the existing live bearer boundary and user-scoped data access. Keep Feature 003/005 authority implementations in their owners’ modules. Exercise ordinary denied/allowed and raw/direct-data negative paths with synthetic fixtures before opening routes. |
| 2. US1 | Implement one immutable publish with same-request reconciliation, current gated list, owner-only management and terminal close. Exercise concurrent identical publish, replay conflict, narrowed/empty list, and no authorization by campus. |
| 3. US2 | Implement the private insert/readback and terminal withdrawal, with unique project/applicant receipt and live pair checks at the transaction. Prove direct-data denial, lost response reconciliation, closure/block/withdraw races and unrelated-project isolation. |
| 4. US3 and promotion | Connect scoped components under `apps/web/src/features/projects/` through the normal routes. Keep validated API errors actionable without revealing why another record is absent. Run keyboard/mobile/browser evidence, quality checks, exact candidate review and record limits. No real-user promotion is implied. |

## Project structure and proportionality

Documentation stays under `specs/004-collaboration-listings-applications/`. Later source scope is one API feature module, one web feature, and the minimum reviewed versioned schema and synthetic access tests under `supabase/`. Use one owner for shared policy/transaction changes; at most two concurrent Fatimania workers with disjoint file sets. Private inbox/manage pages are bounded and only scoped continuations may paginate; public discovery remains campus-only.

## Evidence, rollout and rollback

- Use fictional campus codes and isolated fixtures: owner, eligible applicant, unrelated peer/reviewer, revoked or ineligible actor and unaffected control; do not import any real data, secrets or contacts. Separate test doubles from actual API/data/browser evidence. No participant testing until the full website is complete; 003’s separate real-admission usability requirement is unchanged.
- Before a technical merge recommendation, record exact revision and environment; actual Hono/data isolation, coordinated DB concurrency, relevant lint/typecheck/test/build/format and keyboard/mobile results; and independent review. Include redacted output when useful, not request bodies, private IDs or environment data. No green badge substitutes for an unrun boundary.
- Keep real allowlist, project discovery activation and rollout off. Operator/moderator and appeal ownership, contact-in-text handling, retention/deletion/account cleanup and any future historical reads require explicit recorded decisions and actual proof before real use. No hosted migration, email, or deployment.
- Disable the feature surface first if authority or data behavior regresses. Roll back code without deleting history or reopening closed/withdrawn records. Define migration abort/recovery on disposable data before applying any approved persistent change; do not assume reversing schema changes can restore deleted data.
