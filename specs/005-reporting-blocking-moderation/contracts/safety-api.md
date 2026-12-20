# Safety API contract (review draft)

**Boundary:** candidate public application endpoints for the first **synthetic** slice. There are no live routes or permissions. Reuse [Feature 003's profile contract](https://github.com/Kendot1/fatimania/blob/f80f8585c7193bc12c25017ef61758e9680e097c/specs/003-student-eligibility-profiles/contracts/profile-api.md) and [Feature 004's project context prototype](https://github.com/Kendot1/fatimania/blob/e5dcc376fe2235b64284aa4b908945358a36f619/specs/004-collaboration-listings-applications/private-applications-prototype.md) only after their relevant contracts and actual gates are accepted.

## Strict shape and routes

```ts
type ProjectRef = string // Opaque immutable accepted 004 listing reference, never a member ID.
type RequestId = string // UUID for one deliberate report attempt; not identity or permission.
type FixtureReason = 'fixture-review'
type ReportInput = { projectRef: ProjectRef; reason: FixtureReason; requestId: RequestId; confirm: true }
type ReportReceipt = { received: true }
type BlockInput = { projectRef: ProjectRef; confirm: true }
type BlockReceipt = { blocked: true }
type OwnBlock = { controlRef: string; blockedAt: string } // ISO UTC for caller's outgoing controls only.
type OwnBlocks = { blocks: OwnBlock[] }
type UnblockInput = { controlRef: string; confirm: true }
type AssignedCase = { caseId: string; subjectKind: 'project'; reason: FixtureReason }
type SafetyError = { error: string }
```

| Method/path | Request and success | Acceptance boundary |
| --- | --- | --- |
| `POST /api/v1/safety/reports` | `ReportInput` → 200 `ReportReceipt` | Only an authorized report on the current accepted 004 listing. Identical authorized retry returns the same receipt without an extra write; body contains no case ID, status, project data or outcome. |
| `POST /api/v1/safety/project-blocks` | `BlockInput` → 200 `BlockReceipt` | Under the canonical pair fence add only caller→resolved owner. A second request whose context is now hidden is generically unavailable, not evidence that the previous write failed. |
| `GET /api/v1/safety/blocks/me` | no input → 200 `OwnBlocks` | Live owner only, independent of 003 participation. The isolated fixture displays up to 20 outgoing controls, latest first (seeded well within that bound), with neutral time and no target/owner IDs, aliases, listing text, incoming edges or hidden totals. No production block limit is set; real-use control management needs a separately reviewed usable contract. |
| `POST /api/v1/safety/blocks/me/remove` | `UnblockInput` → 204 | Explicitly remove only the owner's current edge incarnation. Stale/missing/other-owner handle is generically unavailable; do not remove a new control or inbound edge. |
| `GET /api/v1/safety/review/assigned` | no input → 200 `AssignedCase` | One exact current synthetic assignment; no member- or reviewer-provided case search/ID, pagination, role selector, record count or action. A regular, unassigned, expired, revoked, conflicting or out-of-scope actor gets the same generic case-unavailable outcome. |

No additional query keys on these proposal routes. Reject extra fields and implicit boolean conversions. Unknown reason values, array/non-object bodies and unaccepted reference formats do not reach persistence; use strict Zod and size limits. Reference format/maximum follows the accepted 004 contract at exact review rather than inventing another format. `controlRef` is a server-issued opaque **own-edge-instance** handle, not a person ID, directory token, reusable grant or route to other data. `caseId` belongs only to the authenticated reviewer projection. No ordinary member report read, status, detail or reason endpoint. No moderator mutation or notice endpoint.

## Target context and transaction

1. Verify the actor's *live* Auth session from trusted server data and applicable current independent participation. Resolve the submitted 004 `projectRef` to its current immutable listing instance and owner in the approved 004 server data boundary. Require a currently open, permitted listing that belongs to a distinct currently eligible subject; do not require that owner to be online. Never accept owner, applicant, alias, directory card, campus or role as identity. A previously rendered listing or copied reference does not grant authority.
2. For report/block, validate current moderation/visibility, owner relationship and both-direction pair state in the same authorized operation as persistence. Do not bypass a currently hidden target just because it was visible before. A no-context or closed-context safety control stays unavailable; any future broader reporting or target discovery is a separate support decision.
3. For report retry, bind one `requestId` to the same live authorized actor, listing instance and normalized allowed reason. Persist the binding and report in one write; only a retry in the applicable retained window and under current authorization gets the same receipt. In an otherwise authorized current context, same ID with changed intent gives generic 409. A later denied retry is not evidence that the earlier write failed. No additional lookup when authority is missing. Synthetic replay retention lasts for the fixture only; real window, rate and dispute handling remain open.
4. For block create/unblock and 004 apply/other affected writes, share the durable pair fence even if there was no edge. Never treat the absence of an edge row as a lock. Re-read policy facts after acquisition/at the committed authority boundary. Block-first denies late applications; apply-first keeps its private receipt, immediately withholds it on subsequent protected reads if blocked, and does not expose it as an existence signal. See [data model](../data-model.md).
5. Known active edge in either direction and current independent access control apply at the directory/collaboration query, **before** public projection, sort/limit and readback. Keep `{alias,campusCode,skills}` exactly for 003 and preserve 004's reviewed listing/receipt shape. A block may change which records satisfy the current list, not add a reason, a special count, an exception badge or any member identifier. On unblock, compute solely from present authorization and durable history witnesses; never restore from retained UI/query state. Old application history remains withheld after an intervening block; no new history route or automatic reapplication.
6. Reviewer authority is separate from student participation and not a role string. Verify a live caller, active explicit case assignment, time/revocation and conflict restrictions in both server and data checks. If an assignment is ambiguous, unavailable, invalid, or overlapping without an approved selection rule, return no case; don't enumerate candidates. Scope cannot be edited by the reviewer and does not authorize reading 004 applications or participant records.

## Generic responses and UI boundary

- All success, denial and failure replies use `Cache-Control: no-store`. Server and direct-data checks use the latest authoritative state allowed by the agreed transaction model. Do not cache eligibility, review grants, pair evidence or prior results under a new caller. Never record body fields, resolved identifiers/reasons or query results in ordinary logs/traces.
- Known absent/invalid/expired/revoked live Auth: 401 generic sign-in text, no data. Invalid input after live Auth: 400 non-disclosing field errors without echo. Known lack of own participation, where relevant and not a target-specific fact: 403 generic action unavailable. Missing, unrelated, hidden, out-of-scope, stale-own-control or unassigned case/context: same 404 response and no target details. Approved own request conflict: generic 409 with no prior record disclosed. Do not surface per-row reason distinctions via headers, error text, result shape or counts.
- Unknown required dependencies: no mutation or protected data. Use generic 503 for surface-wide outage or an otherwise authorized nondisclosing boundary. If a single-target status would disclose the existence of a hidden record, collapse it to the same generic unavailable response; don't condition a special outage payload on existence. For a potentially visible directory/list row whose required proof is unknown, fail the whole read with no stale/partial state rather than substituting a healthy empty result. A proven excluded row need not fetch irrelevant facts.
- A committed operation may receive an unknown client outcome. Do not show success or repeat automatically; for report reconcile only the same request ID where still authorized, never open a report-status endpoint, and do not claim the original failed if a retry cannot resolve it. For block or unblock refetch the caller's own outgoing controls, not protected counterpart data. Clear sensitive results/forms on live caller, scope or eligibility change. Never promise deletion, case resolution or notification.
