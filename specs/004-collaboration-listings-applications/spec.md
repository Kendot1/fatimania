# Feature Specification: Collaboration Listings and Private Applications

**Feature**: 004 (product F-003) | **Status**: Draft for Spec Kit review
**Baseline**: [PR #6](https://github.com/Kendot1/fatimania/pull/6), `e5dcc376fe2235b64284aa4b908945358a36f619`. The [existing prototype](private-applications-prototype.md) proves a synthetic receipt flow, not publishing, persistence, or readiness.

## Scope

Help an eligible invited participant find a project and register interest. An eligible owner publishes a short plain-text project title and one approved campus after previewing exactly what permitted members will see. An eligible peer filters projects and deliberately submits interest. Only that applicant and that listing’s owner can see a permitted submitted receipt. Both can stop their own participation without a message, introduction, or disclosure of contact details.

This slice has no project edits or reopen, application note or accept/decline, applicant discovery, reapplication to the same listing, public pages, text search, media, notifications, DMs, or contact exchange. A receipt is evidence of interest, not an introduction. There are no real participants, student records, domain changes, hosted writes, or rollout in this slice.

## User scenarios and testing

### US1 (P1): Publish, find, and close a project

**Independent test:** One eligible synthetic owner confirms a project after seeing its exact title, campus and audience; a second eligible member finds it by campus without publishing their own profile. The owner reloads and can still locate the project in their own list. After terminal close, a fresh discovery read no longer includes it, and a new application cannot be created.

- The member list shows only permitted open projects. A filter narrows the list; a supported campus with no matches returns a genuine empty state.
- A live owner who loses participation can still check and close their own listing. A peer cannot inspect owner-only management or close it. No project or applicant data leaks when authority is unknown.

### US2 (P1): Register interest and control a private application

**Independent test:** A synthetic applicant confirms interest from a permitted project card. Reload shows one minimal receipt to the applicant and the same receipt in that project’s owner inbox. No other member or moderator-by-role can read it. The applicant withdraws; the owner no longer sees it and the applicant can reconcile their own terminal result.

- An applicant need not publish a profile. The owner cannot apply to their own listing. Repeated or concurrent submissions under current authority produce one receipt.
- Withdrawing is terminal, idempotent and available only to the live applicant, including after losing participation. It never changes the listing or notifies an external party.

### US3 (P1): Handle withheld or uncertain outcomes safely

**Independent test:** Suppress a listing or pair, then read from an unrelated live synthetic session. The affected card, active receipt or inbox entry disappears without revealing why. Regaining eligibility or clearing a block does not by itself restore a previously invalidated publication or receipt.

- Resolve a dropped publish, close, apply, or withdrawal reply from an authorized state read. If the outcome cannot be established, label it unreconciled. A missing visible item is not evidence that a close or withdrawal succeeded. No automatic mutation retries or premature success.
- Verify both views with keyboard-only input at 320px and 1440px, long fixture text and errors. Labels, focus, pending and error announcements are understandable; no clipped controls, horizontal page overflow, or stale cards from a previous identity.

## Requirements

### Functional requirements

- **FR-001 — Participation:** Every protected request requires a live caller. Publish, discover, apply and active application reads require Feature 003’s current confirmed effective mailbox, active invite, and affirmative adult attestation. Check required parties independently. Campus, role claims, profile content and discoverability opt-in do not grant participation.
- **FR-002 — Explicit publication:** Publish only a normalized single-line title of 1–100 characters and one supported campus after explicit confirmation. Show the intended audience before publishing. Bind the publication to the exact immutable content, the current owner’s eligibility and approved listing policy. Same caller, publication request reference and normalized input create at most one listing.
- **FR-003 — Discovery:** Return up to 10 currently permitted open projects, optionally narrowed by one approved campus. Expose only the opaque project reference, title and campus. No account or profile identifiers, contact links, hidden counts, directory detail route, or inference about other viewers.
- **FR-004 — Terminal close:** An authenticated, independently verified live owner may close their own listing even after known eligibility loss. Close is irreversible in this slice and idempotent. It stops discovery and new applications, hides active application views, and leaves unrelated projects unchanged. A restricted owner-only read can verify the owner’s exact listing state without opening a history of applications.
- **FR-005 — One explicit application:** A currently eligible applicant other than the owner may submit confirmed interest once per currently permitted open project. Bind the applicant to live server identity. Duplicate or concurrent equivalent submissions resolve to one current receipt, without any applicant-supplied identity, message, contact, profile or role.
- **FR-006 — Private submitted receipt:** The applicant sees only their own permitted receipt. The listing owner sees only permitted receipts for that listing. A receipt contains an opaque receipt reference, project reference and submitted state; no aliases, account identifiers, eligibility evidence, moderation details or other applications.
- **FR-007 — Terminal withdrawal:** A live applicant may withdraw only their own receipt, including after participation loss. Withdrawal is idempotent and terminal. The owner receives no reason or terminal receipt; the applicant may reconcile their own confirmed withdrawn state. Reapplication to that listing is out of scope.
- **FR-008 — Safety boundary:** Consume Feature 005’s reviewed listing and reciprocal pair decisions before discovery and new interactions or active receipt reads. Known hidden or unauthorized resources appear absent. No report details, blocking direction, roles or operator metadata are disclosed. Resolve an approved later report/block target from the opaque project reference to its immutable owner inside the authorized server transaction; never add member IDs to Feature 003 or this listing projection.
- **FR-009 — No stale revival:** Terminal states never reopen. Changes in the relevant participation, publication policy, or pair authorization invalidate the applicable approval or receipt view even without an intervening read. Eligibility regain or unblock alone does not restore previously invalidated private receipts. If required continuity cannot be established, withhold the path. Any future history/reapplication policy needs a separate review.
- **FR-010 — Unknown is not success:** Required but unproved authority produces a generic unavailable result without stale or partial records. Treat transport loss or unconfirmed mutation responses as unreconciled, not as a confirmed state. Recheck an authorized read; only an explicit, appropriate user action may retry, using the same publication reference or unique application intent where applicable.
- **FR-011 — Data minimization:** No fields for contacts, handles, links or messages, and no reports or raw records in listing/application responses. Render titles as non-clickable plain text. Tell authors not to enter contact or identifying information; plain text cannot guarantee that, so require reviewed content rules and escalation ownership before real use.

### Non-functional requirements

- **NFR-001 — Enforce at both boundaries:** Verify live identity in the API and independently prove the approved data-layer policy for raw and permitted operations. Tie current authority and uniqueness checks to the write transaction. No service-role workaround, client-enforced rule or stale cache.
- **NFR-002 — Accessible and current:** Use existing accessible UI patterns for keyboard, focus and reflow. Distinguish confirmed empty, denied, unavailable, pending, and unreconciled. Clear private data and ignore old responses when the session or route changes.
- **NFR-003 — Synthetic and reversible:** Work in authorized, isolated synthetic environments with an off-by-default path. No live-user testing or deployment from this spec. Preserve all inherited acceptance and rollout gates.

### Key entities

A **Project** is one immutable, owner-bound listing instance with an open/closed state. An **Application** binds a unique applicant to that exact project with submitted/withdrawn state. **Authority evidence** and **moderation/block decisions** come from the governing features; they are not public entity fields.

## Success criteria

- **SC-001:** The publish → campus browse → explicit apply → applicant/owner readback → withdrawal/close path passes through the actual app and persisted synthetic records, with the same receipt after reload and unrelated records unchanged.
- **SC-002:** All listed negative and stale cases pass at real Hono and applicable direct-data interfaces: no private fields, hidden reason, stale approval, sibling rows, or unverified success. Current authors can still close/withdraw only their own records with a valid session.
- **SC-003:** Response-loss and coordinated database races produce the documented confirmed or unreconciled outcomes, with one unique listing/application and no unauthorized publication, insert, or visibility revival.
- **SC-004:** Record pass/fail for keyboard, focus, status announcements and reflow at mobile and desktop sizes through success, denial and uncertain outcomes. These are technical synthetic checks, not participant usability evidence.

**Gates still open:** Actual Feature 003 and 005 authority and consistency proof; real history retention, deletion and recovery policy; approved moderation, appeal and incident ownership; contact-in-text moderation and separately approved rollout. This does not change Feature 003’s deferred participant study or imply Feature 002 acceptance beyond its adopted evidence.
