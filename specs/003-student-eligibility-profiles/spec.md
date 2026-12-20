# Feature Specification: OLFU School Mailbox Eligibility and Private Profiles

**Feature Branch**: feature/003-student-eligibility-profiles
**Created**: 2026-12-19
**Status**: Draft for owner review (product F-002; repository 003). Feature 002 must be accepted and merged, and the owner must approve the Feature 003 documents, before implementation. The narrower 002 Auth Core milestone, if merged, does not by itself satisfy this prerequisite. Auth Core merged to main at `999f59f` with the hosted acceptance exceptions recorded separately. Do not treat that scoped merge as T001 closure. Planning and review can proceed; feasibility and implementation remain gated by T001/T002.

## Input and scope

Fatimania supports all OLFU campuses, including cross-campus collaboration. It is independent and has no assumed university endorsement or institutional integration. School email verification shows mailbox control, not age, campus, or current enrollment. General feature 002 registration stays unchanged.

## Clarifications and gates

- One all-campus policy for the proposed invited adults-only pilot. For a live signed-in user, participation requires all three independently: a provider-confirmed effective mailbox on an operator-configured exact-domain allowlist, an active invite grant issued by an authorized operator, and affirmative adult self-attestation. Absent or negative attestation denies participation; only the current caller may affirm for themselves, apart from operator-recorded synthetic fixtures in the isolated test environment. Mailbox confirmation is not enrollment or age verification, and self-attestation is not age verification.
- Use the current effective account email and existing native confirmation flow. A pending candidate never qualifies. Under the accepted Feature 002 lifecycle, only the old address can qualify while it is still the provider-confirmed effective address. No separate linking flow or OLFU SSO. The real domain allowlist stays empty until exact domains are verified; the candidate `student.fatima.edu.ph` is not yet confirmed by definitive university guidance.
- Profiles default private. Shared card is alias/display name, self-reported campus and skills only. Optional bio is owner-only. A viewer need not publish in order to browse. Real discovery stays disabled until reporting, blocking, moderation, retention, and separate launch review. Synthetic demonstration only.
- Owner review remains required for this spec and plan. Before real rollout confirm domain, adult-cohort grant authority, moderator, retention/deletion and re-verification process. No hosted migration or live data in this slice.

**Acceptance traceability only.** FR-001 refers to the actually accepted Feature 002 Auth surfaces; this slice does not enable held settings. Apply the existing API contract's caller-bound preview and separate consent-write generation to FR-005/007 and SC-002. The existing stale-delay cases are: prior enable after a later already-off opt-out, stale confirmed delete after an edit/recreation, and no confirmed state from a lost response. These checks do not add product capabilities or change the requirements.

## User scenarios and acceptance

### US1 (P1) School mailbox and participation status
A live signed-in user can inspect their own mailbox, invite-grant and adult self-attestation statuses separately. All three passing permits profile editing. A personal, unconfirmed or look-alike effective address, an inactive or missing grant, absent or negative attestation, or unavailable eligibility evidence denies participation without blocking ordinary authentication. A pending candidate does not replace the old effective address. Never disclose another account or infer enrollment. Test positive and negative cases with synthetic identities.

### US2 (P1) Control a private profile
Eligible owner can create/edit one private profile, reload, preview exact disclosure and delete explicitly. Saves never publish; invalid input or failed save preserves prior settings. Preview omits bio/contact/email/ID. Other users cannot read drafts or write them. An owner with a live session who loses eligibility can still read, unpublish or delete their own draft; cannot edit or opt in. A revoked/expired session grants no access. Profile deletion does not delete Auth or grant.

### US3 (P2) Cross-campus discovery
A synthetic eligible owner explicitly opts in after seeing the exact card preview. Another eligible viewer can see that card in a bounded cross-campus list without publishing their own. An approved campus filter is optional; there is no text search or individual detail route. A card with withdrawn, suspended, stale or missing consent is absent at the next read. Anonymous or ineligible viewers see no directory data or existence information. No real-user activation in this slice.

## Functional requirements

- FR-001 Preserve existing signup, confirmation, sign-in, and account settings. Personal email does not block basic authentication.
- FR-002 Trusted effective confirmed account address; parse and case-normalize domain, exact allowlist match only. No client claim, suffix/prefix/wildcards, or campus inference. Empty real allowlist by default.
- FR-003 Separately evaluate the effective confirmed mailbox, active operator invite grant and affirmative adult self-attestation; never infer one from another. Only authorized operators issue or revoke grants. A dedicated caller-bound attestation action cannot issue or revive a grant. An operator can record attestation only as a synthetic fixture. `GET /api/v1/profile/me` returns these statuses and the live caller’s own draft, if any, including after eligibility loss.
- FR-004 One private owner profile: alias 1–50 characters, one supported self-reported campus, up to 10 distinct skills 1–32 characters, optional plain-text owner-only bio ≤280 characters. Reject unexpected fields and cross-account changes.
- FR-005 Separate explicit opt-in (default off) after exact preview. The server must confirm and store current approval linked to the applicable eligibility, consent policy and shared-card revisions. A stale approval is rejected; a missing or unknown result does not imply publication. Refresh authoritative status before reporting success. A live owner can unpublish at any time.
- FR-006 Narrow directory projection of alias, campus and skills only. A bounded list serves eligible viewers and currently eligible opted-in targets from all campuses, with only an optional approved-campus filter. No text search, detail routes, public indexing, raw records or unapproved direct database access.
- FR-007 Opt-out, gate loss, deletion, a changed effective mailbox, or a governing consent revision change invalidates prior publication at the next read. Gate loss and regain require a fresh preview and opt-in even if no directory read took place during the lapse. Editing shared alias, campus or skills suspends visibility until the owner previews and opts in again; editing only the private bio leaves consent unchanged. Confirm profile deletion; remove profile, skills and consent. Account deletion also removes dependent grants and attestation. Do not promise retracting screenshots or external copies.
- FR-008 No institutional credentials, school IDs, birthdates, contacts, verification documents, email mirror or evidence in profiles. Safe errors without existence disclosure.

## Non-functional requirements

- NFR-001 Independently enforce live authorization in API and database boundary with default-deny, caller-bound access; UI route guards are UX only.
- NFR-002 Keyboard-operable and labelled UI, safe loading/empty/errors, visible focus and announcements at 320px and 1440px.
- NFR-003 Synthetic development and tests only; no hosted migrations, actual student accounts, institutional integration or launch without applicable reviews.

## Success criteria

- SC-001 All unauthenticated, invalid session, wrong-domain, unconfirmed, missing/revoked/expired grant, absent/negative attestation and cross-user denial cases pass API and direct data boundaries without private data leaks.
- SC-002 Two eligible synthetic cross-campus peers see only the opted-in shared fields. Opt-out, loss, deletion and changed mailbox, policy or shared-card revision hide the prior card on the next read. Test a lapse and regain without an intervening read, a private-bio-only edit, and stale or unknown opt-in results.
- SC-003 Owner direction: no participant testing on any feature until the full website is complete, including studies with synthetic data. This criterion is **DEFERRED / NOT RUN**, not a feature merge gate. Before admitting real users, separately approve and run the isolated synthetic-data study: at least four of five participants must save, preview and opt out unaided and correctly explain the audience; record keyboard, mobile and desktop results. Real-user admission stays blocked until measured and passed. Technical synthetic acceptance and rollout approval remain separate.

Out of scope: listings/applications, chats, feed, AI, media, institutional integrations, moderation implementation, live directory. Those proceed in later reviewed Spec Kit slices.
