# Resources, opportunities and organizations — F-006 planning candidate

**Status:** Unnumbered roadmap review only. Product F-006 is a later item in the [product scope](../product-scope.md) and [delivery roadmap](../delivery-roadmap.md). This proposal does not assign a Spec Kit number, approve implementation, collect material, or activate a catalog.

## First slice

Help an eligible invited member find a relevant entry and judge how current it is. Build one bounded, read-only view from fictional fixtures: one resource, one opportunity and one organization. Show only title, short summary, type, campus applicability, provenance and when it was reviewed. A dated opportunity shows its deadline and time zone. Explain that the catalog is community-curated, not an official university source; an organization card is not an endorsement, verification badge or member roster.

Use native type and optional approved campus filters. They combine to narrow results. Campus-neutral entries qualify for any chosen campus; clearing filters is not a permission change. A candidate cap of 10 current permitted entries with a stable order is sufficient for the first fixture. Filter before the cap; no hidden totals. Reuse the already reviewed participation and catalog-code boundaries, not a profile or its discoverability consent as a prerequisite for viewing.

No member listings or curator UI, real content ingestion, scraping, file uploads, copyright/branding claims, institution integrations, personal contact information, registration/application, payments, or AI summaries. Show fictional provenance in fixtures. Do not add a clickable destination that pretends to work. Before a real destination can be shown, require approval of the source and exact URL, make the external destination clear, and never append member identifiers or use a silent redirect.

## Read boundary

- Expected member view: a bounded list of permitted, published and current cards. Draft, withdrawn, expired or known-invalid-provenance entries are absent. Use a server-owned clock for deadline/freshness with a deterministic fixture clock. If current publication, audience or provenance authority cannot be established for an otherwise visible row, return an unavailable response, not a stale card or a healthy empty result.
- Live eligibility is checked by the existing authorized interface. Do not expose source notes, curator identity, internal flags, data-row access, school records, or real private contacts. Ordinary members have no create, update, publication or withdrawal path. Only approved disposable fixture setup seeds entries for the test.
- Distinguish loading, an empty healthy catalog, valid filters with no matches, and a failed underlying read. Clear old results on account/scope change. Use the existing React/Hono validation and user-scoped data approach when reviewed; this document does not register a route or define a production curator role.

## Acceptance to be tested, not run

| Case | Expected evidence |
| --- | --- |
| **CAT-01 — browse and narrow** | Eligible fixtures see the three types and exact permitted fields. Type/campus filters and Clear work after reload; a campus-neutral fixture behaves as specified. Time zone and provenance do not imply endorsement. No required real sign-up or destination navigation. |
| **CAT-02 — audience and read-only** | At actual API/data boundaries, signed-out, revoked or ineligible viewers receive no records or hidden detail; ordinary eligible viewers cannot create, edit or withdraw. Filters cannot reveal another audience’s records. Verify an unaffected allowed entry. |
| **CAT-03 — freshness and withdrawal** | Advance the controlled clock across the deadline and withdraw an unexpired fixture. Both disappear on the next authorized read where appropriate; record exact prevented output. Known bad provenance never gains a current/official label. Unknown required authority does not expose a partial or previous list. |
| **CAT-04 — usable outcomes** | Keyboard at 320px and 1440px for label, focus, filtering/clear, long text and announced empty versus unavailable states. Confirm an identity/scope change clears previous content. Keep test destinations inert. |

## Prerequisites and holds

1. Confirm this catalog solves a distinct need from collaboration projects or discussions. It can be reviewed independently of discussion writes; use neither as an authority for catalog access.
2. Before real wiring, adopt the proven live participation/data interface from 003 and define permitted catalog sources, withdrawal rules and data projections in a reviewed Spec Kit contract. Apply reviewed safety decisions to any relevant source or audience; do not invent a report/target route or operator grant from 005’s project scope.
3. Before real content, name who vets sources, source rights, correctness, expiration, removals and correction requests. The isolated view does not decide curator access, link policy, retention, or how often sources are reviewed. Real records, external activity, participants and release remain unapproved; no fixture result substitutes for those decisions.
