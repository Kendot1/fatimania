# Feature Specification: Reporting, Reciprocal Blocking and Case Review

**Feature branch:** `specs/fatimania-delivery-roadmap-005` (planning draft)  
**Product scope:** F-004 pilot safety. This is not product F-005 community feed.  
**Status:** Exact-scope review candidate, synthetic only. No product implementation, report collection, staffing, hosted changes, technical acceptance or launch authorized.

The [roadmap](../../docs/delivery-roadmap.md) and [existing prototype](privacy-boundary-prototype.md) establish the source scope. This specification narrows the first journey to an authorized project report, a private block from the same kind of currently visible listing, and least-privilege viewing of one explicitly assigned synthetic case. The review projection is not an adjudication. It neither authorizes moderator actions nor finishes the broader F-004 requirement for real-user readiness.

## User Scenarios & Testing

### US1 — Submit a report about an authorized project (P1)

An independently eligible, signed-in fixture member sees another member’s currently available Feature 004 project. They choose the one synthetic reason and explicitly confirm after seeing that only the assigned safety reviewer can view the reason. The form asks for no free text, attachments or personal information. The result confirms receipt only. There is no report-read or report-status page for ordinary members, including the reporter and the project owner.

**Independent acceptance:** Submit from an accepted 004 project context, prove one durable case and one generic acknowledgment even on same-submission retry, and let a different, explicitly assigned synthetic reviewer open its minimal record. Remove or restrict that context before a fresh attempt: no case is written and the error does not distinguish missing, ineligible, blocked, own or otherwise unavailable projects. If delivery is uncertain, the screen does not claim success or failure. See [A501–A503](tasks.md#acceptance-cases).

### US2 — Quietly block a known counterpart and remove only your own block (P1)

From an eligible member’s currently visible 004 project, allow a deliberate block of **that project’s owner**, resolved by the server. A block in either direction hides counterpart content from both sides in approved profile directory and collaboration surfaces and prevents newly forbidden participation. This does not identify either person from a 003 profile card, require them to publish a profile, or contact the other person. The blocker may manage their own outgoing control even after losing participation eligibility, provided their session and control ownership remain live.

**Independent acceptance:** Check A→B and B→A separately; both actors get the same results as if the restricted item were absent. An unaffected C still gets normal access. With two fixture-seeded outgoing edges, removing only one leaves the other effective. Neither unblock nor a temporary lapse/restoration of any other authority restores cached data or previously withheld applications. An old application or block reference cannot reinstate data or remove a replacement control. See [A506–A510](tasks.md#acceptance-cases).

### US3 — Open one explicitly assigned synthetic case, not a general queue (P1)

A live independent reviewer with a current trusted grant for exactly that case sees only its restricted case reference, project kind and allowlisted reason. Ordinary membership, project ownership, report submission, a reviewer label or a role in a different case grants nothing. The reviewer does not receive a transcript, raw listing or application, reporter/subject identity, attachment, contact detail or another case. There are no reviewer writes or notices.

**Independent acceptance:** A reviewer can open only the authorized case, while an ordinary member, participant, conflicting, unassigned, expired, revoked or out-of-scope reviewer receives no case data and no existence signal. Check the direct-data boundary separately from Hono. See [A504–A505](tasks.md#acceptance-cases).

### Edge cases

- Current listing existence, eligibility and both block facts must be independently established. Known excluded objects look absent; if necessary facts for a potentially visible item cannot be established, return no stale or partial protected data. A known exclusion need not fetch an unrelated unknown fact.
- A request in flight and a newly committed block must use the same server-side pair authority as 004 reads/writes. The order, not request arrival at the browser, determines eligibility. The first read after block/unblock is evaluated afresh even if no application was read during the block.
- A project reference never grants access and cannot be repurposed as a person, account, directory or reviewer identifier. Current consent and participation are never inferred from a previous view.
- Server failure, a lost response, stale ownership or a re-created block do not justify repeating a mutation with a different request identity, exposing more fields or announcing success.
- Keyboard focus, status announcements, empty and error states are useful without revealing the counterpart’s block or case existence.

## Requirements

| ID | Requirement |
| --- | --- |
| FR-501 | Require a current live, eligible reporter and a currently accessible, open 004 listing owned by another eligible subject. Derive ownership and its immutable listing instance server-side; use strict inputs and current authorization inside the operation. Profile publication is not a prerequisite. |
| FR-502 | Store only the minimum report and request binding. Enforce one durable report for one confirmed request within its reviewed replay window; acknowledge with a generic receipt and do not reveal case identity, status or result to any ordinary member. |
| FR-503 | Require a current live, trusted exact-case review grant with explicit scope and no case-party conflict; expose only `caseId`, `subjectKind` and the allowlisted synthetic `reason`. No role administration, mutation, search, general queue or access transfer. |
| FR-504 | Create a directional block only from a live eligible caller’s authorized listing context. Current block in either direction suppresses both parties’ covered data/interaction, before sorting and taking the result bound. No block alert, hidden count or cause. |
| FR-505 | A live verified owner alone may see and revoke a current outgoing block control; no target ID or incoming-block state is exposed. A stale reference is not valid for a replacement. An unblock clears only that edge, never consent, eligibility, other blocks, moderation or application-history decisions. |
| FR-506 | 004 and 005 use one durable unordered pair fence for dependent operations, even when there is no block row yet. A recorded block transition invalidates applicable old application visibility without an intervening read and cannot silently revive it on unblock. No automatic old receipt restoration, application state change or reapplication. |
| FR-507 | Default-deny database grants and RLS, correct caller/scoped projections, safe errors, `Cache-Control: no-store`, and no shared/member-case cache or sensitive server logs. Missing trusted evidence fails closed. No routine privileged client path. |
| FR-508 | Use deliberate confirmation, plain wording, keyboard/focus management, labeled inputs, readable errors, responsive layout and non-disclosing announcements. Show distinct loading, legitimate empty, generic unavailable and unknown-write states. |
| FR-509 | Keep this slice gated to approved synthetic setup. No invitations or institutional claim, real domains/people/reports, notice dispatch, case files, enforcement decisions, appeal UI, discussion threads, messaging or runtime activation. Preserve the broader safety gates for any later pilot. |

**Key entities:** immutable 004 listing reference, private report/replay binding, exact-case grant, directional block control, and durable pair witness. These are data meanings, not approved SQL, namespaces or retention defaults; see [data model](data-model.md) and [API contract](contracts/safety-api.md).

## Measurable outcomes

- **SC-501:** One authorized report yields one durable report and generic receipt for the same confirmed attempt. All denied or uncertain access paths expose no report data; an independent authorized reviewer sees exactly three allowed fields. Satisfy A501–A505 across actual applicable API, database and browser boundaries.
- **SC-502:** In both directions, covered list surfaces and new application writes enforce the same current pair decision. An unrelated control stays visible; missing required authority returns no stale result. Race and no-read block/unblock cases make prior history stay withheld without mutating it. Satisfy A506–A511, including actual separate database connections.
- **SC-503:** The three synthetic journeys retain correct focus, wording and disclosure at 320 and 1440 CSS pixels; exact-candidate security review, CI and cleanup are recorded. Satisfy A512–A514 with no real participants or rollout.

## Explicit open decisions

Actual reviewer assignment/expiry/conflict administration, staffing and a support path for harm without a currently visible project, incident escalation, possible moderation actions and appeals, purpose and retention/legal disposition of reports, access events and blocks, withdrawal/account-deletion behavior, safe reasons and abuse limits, an operable block-management UI at real scale, and any notices require separate approval. No assumed university roles, real moderation policy or production data rights. Feature 003 T001/T003 and Feature 004 product integration are unpassed dependencies. The project-wide five-person study remains deferred until the full website is complete, before real users; this is neither that study nor a pilot approval.
