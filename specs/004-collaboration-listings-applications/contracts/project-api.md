# Project and private application API (draft)

Proposed contract for [Feature 004](../spec.md). Routes below are not implemented by PR #6’s `/fixture` test. All actions bind the live caller on the server and use the [data authorization contract](../data-model.md); nothing here enables real discovery.

## Shapes

```ts
type ProjectRef = string // Opaque server-issued UUID; not proof of access or an owner ID.
type PublishRef = string // UUID for one user-confirmed publish intent, scoped to its caller.
type CampusCode = string // Exact configured catalog code, not eligibility evidence.
type ProjectCard = { projectRef: ProjectRef; title: string; campusCode: CampusCode }
type PublishInput = { publishRef: PublishRef; title: string; campusCode: CampusCode; confirm: true }
type ListingState = 'open' | 'closed' | 'withheld' | 'unknown'
type OwnedListing = ProjectCard & { state: ListingState }
type Intent = { confirm: true }
type Receipt = { applicationRef: string; projectRef: ProjectRef; state: 'submitted' | 'withdrawn' }
type Page<T> = { items: T[]; next: string | null } // Owned collections only.
type ApiError = { error: string }
```

Use strict Zod at request boundaries and explicit responses, not serialized records. Normalize titles to NFC and trim at ingress before checking 1–100 Unicode code points and a single line without embedded controls. Validate a supported exact campus code and UUID references. Use the same normalized fields when comparing publish retries. Do not accept user IDs, roles, eligibility/consent evidence, owner/project substitutions, a message, contact field, remote content, or unknown fields/duplicates. Use JSON for mutations and no state changes on GET. Apply `Cache-Control: no-store` to all responses, including errors. An opaque reference and a continuation are never authority.

## Routes

| Route | Input → confirmed result | Permission and scope |
| --- | --- | --- |
| `POST /api/v1/projects` | `PublishInput` → 201 `OwnedListing`, or 200 on a same-intent replay | Live eligible caller with current posting permission. Bind the exact title/campus and publication authority to the caller. Same caller/ref with different normalized input gives 409; a replay never edits, reopens or republishes the original. Serve only fresh state. |
| `GET /api/v1/projects` | Optional single `campus` → 200 `{ projects: ProjectCard[] }` | Independently eligible viewer and currently authorized publication by eligible owner. Apply reciprocal pair and listing decisions before bounding. Newest first with an internal stable tie-break, up to 10, no total or continuation. No public project detail or profile lookup. |
| `GET /api/v1/projects/mine` | No query or one `after` → 200 `Page<OwnedListing>`; alternatively exact `publishRef` → 200 `{ listing: OwnedListing \| null }` | Live owner only. Read only their authored title/campus/reference and safe state, including after participation loss. No other member’s data, reports or application counts. Exact lookup reconciles a publish/close; a missing result in a bounded page is not proof of absence. |
| `PUT /api/v1/projects/:projectRef/closure` | `Intent` → 204 | Live owner only, independently of current participation. Confirmed terminal close or repeat of that close; no application information, reason, or notifications. |
| `POST /api/v1/projects/:projectRef/applications` | `Intent` → 201 `Receipt`, or 200 same currently authorized `submitted` receipt | Live eligible applicant other than the owner; current eligible owner, valid open publication, and permitted reciprocal pair. One record for this applicant/project. Does not revive or reapply after withdrawal or invalidation. |
| `GET /api/v1/projects/:projectRef/applications/me` | None → 200 `Receipt` when independently authorized | Lookup only the live caller’s record. An active receipt requires current participating parties, open authorized listing and unchanged receipt authority. The caller may read their own verified terminal `withdrawn` receipt (only the three fields above) after participation loss, while it still exists; no archived listing or other user’s data. |
| `GET /api/v1/projects/:projectRef/applications` | Optional one `after` → 200 `Page<Receipt>` | Currently eligible listing owner only, on a permitted open listing. Include only authorized `submitted` receipts after current check of each applicant and pair. No owner read of withdrawn/withheld history, no applicant browsing the inbox, no moderation-role bypass. |
| `PUT /api/v1/projects/:projectRef/applications/me/withdrawal` | `Intent` → 204 | Live applicant only, independently of current participation, listing closure or pair visibility. Confirmed terminal withdrawal or repeat; never changes the project, exposes another applicant, or reactivates interest. |

Private continuations are bounded to 20 returned records, in stable newest-first order, and bound to the exact owner, collection and project where applicable. Reapply current filters before each page and do not include hidden totals or withheld identifiers in continuation metadata. Reject malformed, wrong-scope or ambiguous queries without revealing which other record or user exists. An exact `publishRef` lookup and `after` cannot be combined. `204` has no body.

## First publication: confirm the audience rule

Before the first insert for a publish intent, verify that the rule determining who may see the listing is the one the owner reviewed. If it materially changed, do not publish under the new rule. An otherwise authorized owner must see the new audience and explicitly confirm a fresh intent. If continuity cannot be proved, withhold the write.

A `publishRef` used only to deduplicate requests, a 003 profile-preview revision and current 005 listing permission do not establish which audience rule the owner saw. A demonstrably fixed rule from review through write also satisfies this requirement. Membership and pair changes under the same rule still use current access checks; do not snapshot or expose the member list. This is a feasibility condition, not approval for a new endpoint, token or store.

## Denial, uncertainty and retry

- **400** invalid syntax, shape, confirmation, query or campus. **401** absent or invalid live caller. **403** known participation denial for publish/discover/apply; no participation evidence in the response.
- **404** same generic not-found for unknown references, unauthorized targets, closed/blocked/withheld active paths and wrong ownership; no distinction by cause or blocker. A valid exact owner read can say their own listing is closed, withheld or unknown, but never why. If considering a currently permitted repeat application, a previously terminal or invalidated own record is not returned as submitted.
- **409** conflicting publish reference reuse after verifying caller and ownership; never echo original payload in an error.
- **503** required authority or data unavailable; no partial list or stale positive result. A known-excluded row needs no unrelated fact. Independently verified owner state may show `unknown` if only publication visibility is unresolved; that is not a successful close or active permission. If caller or ownership cannot be verified, no record is returned.

A dropped response leaves the action unreconciled. After publish, read the exact owned `publishRef`; after close, read the owned state; after apply, read `/applications/me`; after withdrawal, only a verified own `withdrawn` state proves completion without the acknowledged `204`. A missing card/receipt alone proves none of those writes. Provide a check action, not an automatic retry. If the member deliberately retries after reconciliation, keep the same normalized intent and scoped publish reference or same applicant/project; close and withdrawal repeat only the same terminal transition. Reject stale UI responses for an older caller, route or action. The feature is not permitted to resume hidden history to simplify reconciliation.

## Feature 005 target contract

A later separately reviewed report listing/block its owner action can take only a current, caller-visible `ProjectRef` from the approved list. Resolve the immutable owner inside the same authorized operation; verify live eligible caller and target, current listing visibility, and applicable pair authority before the first effect. Never accept an alias, applicant ID, account ID, or profile/directory ID. No reporter, reason, blocked-by state or owner account reference comes back through this API. Any management/reconciliation of a block after the listing disappears belongs to 005’s own authorized receipt, not a hidden-record bypass in 004.
