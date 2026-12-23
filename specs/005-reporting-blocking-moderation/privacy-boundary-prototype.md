# Feature 005 / Product F-004: privacy boundary prototype

**Status: synthetic design review only.** This slice models how an approved report or block affects a member-visible response. It does not register an endpoint, store data, choose moderators, send notifications, or approve a launch. Scope comes from [the product scope](../../docs/product-scope.md) and [project constitution](../../.specify/memory/constitution.md). See [the delivery roadmap](../../docs/delivery-roadmap.md) for dependencies.

## Contract to prove

- **Directory:** Start with a trusted permitted viewer and the current Feature 003 participation/consent decision for each candidate. Before exposing a card, establish that neither member blocks the other. If either does, return the same list shape as if that card were absent. No direction, state, reason, identifiers, or hidden totals appear. The card still contains only alias, campus code and skills. Unblocking removes that edge; it does not establish eligibility, renew consent, undo a reciprocal block, or restore a cached card.
- **Missing evidence:** A known-denied viewer receives no records. If an otherwise possibly visible row lacks required authority (including an unresolved block check), the whole model response is unavailable, not a stale or partial directory. If the row is already known to be excluded, another fact is not needed. A healthy response can contain zero cards. These are internal states, not new public error or route contracts.
- **Report reason:** There is no report-read surface for ordinary members, including the reporter and reported person. A member submission receipt may acknowledge a confirmed submission without case data or implied action; it is not tested here. Only a currently authorized, case-scoped reviewer may receive the minimum internal view (fixture case reference, subject kind, submitted reason). No raw record, reporter/subject identifiers, notes or report content belongs in directory cards, notices or general logs. A report is not itself a moderation decision.

No row or grant comes from user-provided role or eligibility claims. Production will need fresh server and data-layer decisions from the same authorized read, and pair filtering before the public result is bounded. Filtering only in the browser or after forming a public page is not enforcement. This prototype does not undo previously seen data.

## Run the fixtures

From the repository root with Node 24:

```sh
node --test specs/005-reporting-blocking-moderation/fixtures/privacy-policy.test.mts
```

- **P1 / visible and denied:** An eligible viewer can see unrelated permitted cards in the approved shape. Denied or unverified viewers see no records.
- **P2 / reciprocal and unavailable:** Either block direction or both produces the normal absent-card result. No eligibility/consent revival, no partial records if required facts are unavailable. Verify an unrelated card is unchanged.
- **P3 / privacy:** Unknown, missing, unrelated and nonreview cases expose no case data; only a matching, currently authorized reviewer sees the explicitly projected reason.

These cases check a pure TypeScript reference contract with fictional values, not a browser, authentication, moderation write, row-level security, race, or production configuration. The fixtures are intentionally outside the application and cannot enable discovery.

## Before product implementation or rollout

1. Review the complete Feature 005 specification, plan and acceptance criteria. Decide who owns the report queue, moderation, appeals and incident response; set reason/retention/deletion rules and whether any basic notices are needed. No owner or policy is assumed here.
2. Design safe, server-validated report/block targeting with Feature 003 and 004. The draft directory has no member IDs or profile-detail routes. Never target by displayed alias, and do not add an identifier or a new endpoint via this prototype.
3. Implement the minimal reviewed write/review/read path with server authorization and default-deny data access. Prove a reciprocal block and exact reason privacy at the actual Hono and applicable database interfaces, with ordinary synthetic member and reviewer roles. Include revoke/unblock, concurrent changes, stale reads, and generic unavailable responses at both the list and any approved interaction surface.
4. Verify the report/review and blocking journeys through the actual keyboard-operable app with isolated fixtures, exact CI and independent review. Keep the real allowlist, discovery and pilot disabled until all safety, operations, retention, acceptance and separate rollout gates pass.
