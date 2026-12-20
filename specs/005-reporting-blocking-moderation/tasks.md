# Tasks: Feature 005 first safety slice

**Status:** All tasks and acceptance cases below are **NOT RUN / not cleared**.  
**Input:** [specification](spec.md), [plan](plan.md), [research](research.md), [data model](data-model.md) and [API contract](contracts/safety-api.md).  
**Tests:** Mandatory. Begin with a demonstrated missing behavior in the correct environment, not a failed setup. Small changes, exact validation, no weakening acceptance to get a pass. All actors and records synthetic. No real provider, participant, study, deployment or notices. The earlier nine pure prototype tests are a separate boundary and not counted here.

## Setup and prerequisites

- [ ] T501 Pin the accepted 002/003 dependency and 004 closed-slice context, with actual known session, participation/consent and caller-scoped listing security evidence. Keep 003 T001/T003 and 004 technical checks explicit; internal/Auth Core merge and prototypes are not passes. Preserve the existing 003 three-field, no-ID projection and no new 004 detail route.
- [ ] T502 Analyze/review exact 005 scope, candidate route and field table, generic denial/privacy, confirmation and exact-case authority. Resolve technical fixture-only reason/grant and outgoing-control projection; document real staffing, enforcement, data disposition and safety-policy decisions as unresolved when applicable.
- [ ] T503 Review 004/005 shared fence, authoritative pair initialization, transaction ordering, snapshot eligibility, durable application witness, unknown dependency behavior and supported surfaces. Identify what remains closed if history or assignment is not safely proven. Review actual grants/RLS and least privilege before approved isolated feasibility. No existing LAN/hosted database.
- [ ] T504 Approve and pin exact fresh disposable local Auth/API/PostgreSQL environment, dedicated roles, synthetic authority and cleanup scope. Record exact-base grants, identity and independent revoked/direct authorization. Do not run a migration, provider test or fixture requiring a real account until the relevant authority and isolation are approved. No fixtures for real categories, reports or active users.
- [ ] T505 [P] Draft explicit RED assertions for strict server inputs, live owned context, non-disclosing outputs, trusted-source failure, exact assignment, both edge directions, history across no-read transitions and caller/role changes. After G501/G502 only, verify the minimum narrow server/data seam without enabling any real surface or importing a reference prototype into runtime.

## US1: report (P1)

- [ ] T506 [P] [US1] Test authorized one-listing submission, false/missing confirm, bad reason, current eligibility, stale/closed/missing/blocked and unrelated context, own listing denial, no caller-selected owner/subject. Include response/body/log minimization and actual direct-data grants. A501–A502.
- [ ] T507 [P] [US1] Test lost response, same authorized request duplicate/concurrency, replay after loss of permission, changed request on same authorized key, and independent member separation. Separate initial result and retry from a new attempt. A503.
- [ ] T508 [US1] Implement after review the minimal authorized report + caller-scoped replay binding and generic receipt. Add the explicit one-reason synthetic member dialog, including cancel, pending, denied and unknown states. No case ID/status returned and no reporter/target notices.

## US3: view one assigned case (P1, independently gated)

- [ ] T509 [P] [US3] Test independent live reviewer exact-case projection. Reject wrong/unassigned/expired/revoked/conflicting/grant-outage outcomes in Hono and actual database roles, member/participant/role-label access, and any raw grant/other case read. A504–A505.
- [ ] T510 [US3] Add only the isolated reviewer view with independently verified per-case assignment, authenticated scoped projection and no ordinary case/member input. Seed assignment through the approved test operator only. No reviewer role mutation, queue search, hide/restore, sanctions, appeals handling, audit design or notices.

## US2: reciprocal block and safe own revoke (P1)

- [ ] T511 [P] [US2] Test visible project-owner targeting; no directory IDs/alias target, applicant targeting, self-block or resolution from hidden/stale context. Test both directional cases separately before bounding and an unaffected third actor. A506–A507.
- [ ] T512 [P] [US2] Test two actual database connections for simultaneous first apply/report/block with no edge; use deterministic coordination and verify committed row/outcome ordering. Prove reciprocal edges remain distinct when both are seeded, owner-only revoke, stale control replacement, and durable no-read block→unblock invalidation with an independent first read. A508–A510.
- [ ] T513 [US2] Implement the reviewed private direction, exact own-control incarnation and transactional shared pair authority after feasibility; apply the same current visibility before 003/004 projections and relevant writes. Withhold stale application history, keep unsupported surfaces dark, leave account/eligibility/consent untouched. A late unblock cannot clear non-owned, inbound or re-created controls.
- [ ] T514 [US2] Implement the minimal confirmation and own controls UI. Never announce the other side's action, infer block from list absence, display member IDs, or change application state. Refetch authoritative own controls/current projections on ambiguous or completed actions; never restore stale UI results.

## Cross-cutting validation and release hold

- [ ] T515 [P] Independently test least privilege/current role and unknown proof handling on all allowed list, own receipt, owner inbox and action paths, including field/cap/filters, no-store and no sensitive body/log/error/telemetry leakage. Establish precise fail-closed behavior when 003, 004, pair or reviewer authority is unavailable. A511–A512.
- [ ] T516 [P] Run intentional keyboard and 320/1440 CSS-pixel actual browser checks with isolated fixtures only. Confirm focus restoration/removal, alert/notification privacy, input errors, cancellation and scope/account-change state clearing. No real participants or invitation. A513.
- [ ] T517 Run reviewed fresh setup/disablement, cleanup, exact lint/format/typecheck/test/build/required CI and independent privacy/accessibility review. Record cases with their actual boundary, no false green from reference fixtures. Keep unsupported features disabled. A514.
- [ ] T518 Leave broader F-004 decisions open: staffed authority and escalation/appeals, operational actions and restricted audit, reason and abuse rules, retention/account deletion/withdrawal, appropriate notices, plus entire-site usability and separate real-use approval. This task is not evidence of launch readiness.

**Sequencing:** T501–T505 precede runtime work. After scope/feasibility, US1 and US3 can develop in distinct files using the shared contract; US2 requires the exact shared 004/005 pair fence before integration, not a new live dependency on the entire 005 rollout. Cap active repo work at two workers and distinct file ownership. Finish all required affected cases before technical promotion.

## Acceptance cases

| Case | Layers | Evidence required |
| --- | --- | --- |
| A501 Report receipt | Component, Hono, actual DB, browser | A live eligible A confirms one fixture reason on B's permitted listing. Only a durable acceptance yields `{received:true}`; one row bound to the attempt. B, unrelated C and A see no member report-read data or case status. Cancel/no confirmation writes nothing. |
| A502 Report context | Hono, actual DB/RLS | Verify strict shape and current caller/owner/context. Ineligible or revoked A, absent, own, closed or restricted listings and unrelated actors do not write or learn a subject detail. No general read/write grant or user-selected owner. |
| A503 Report replay | Hono, actual DB, browser failure state | Same authorized attempt including simultaneous retry produces one case; stored binding survives unrelated reads and changed input cannot repurpose it. Lost response and later unavailable authorization do not disclose a prior case, mislabel success/failure, or cause automatic new submission. |
| A504 Review projection | Hono, actual DB/RLS, browser | A separate verified active case-specific reviewer sees exactly caseId, project kind and allowlisted reason. No raw subject/reporter identifiers, evidence, application, contact or other case; no ordinary actor can access the projection. |
| A505 Exact assignment | Hono and actual DB/RLS | Refresh after expiry/revocation and test wrong scope, unassigned, conflicted report party and unavailable source. Direct and API roles agree. Restrict even a reviewer with a valid but different grant, including any state inferred from error shape. No grants or cases can be changed by reviewer. |
| A506 Project-bound block | Hono, actual DB/RLS, browser | From a currently permitted 004 project A deliberately blocks B. Resolve only immutable owner internally; no directory ID/alias/applicant or ownership fields, no hidden target lookup, and no block-specific notice to B. A lost response reconciles only own outgoing controls. |
| A507 Reciprocal visibility | Hono, actual DB/RLS, browser | Test A→B and B→A in separate initialized scenarios and a distinct unblocked C. Blocked cards/listings are absent in covered views before sorting/bounding; current 003 card and 004 response fields unchanged. Both actor directions cannot start forbidden applications. |
| A508 Concurrent first write | Actual DB with separate connections and Hono | From no pre-existing edge prove both serialize under the same unordered pair fence. Block-first prevents late application; apply-first leaves one private persisted receipt, immediately withheld on the next affected read. A report write also uses current visibility; no authorization based only on earlier reads. |
| A509 Own revoke and resistance to stale controls | Hono, actual DB/RLS, browser | Two directed edges seeded in isolation. Removal of A's current outgoing edge leaves B's edge active; other owner's edge and old ref do not resolve/remove. A live ineligible owner still sees only their independently authorized outgoing control; expired/revoked/unknown caller gets none. |
| A510 No-read block history | Actual DB, Hono | Already accepted receipt, then authorized block and unblock commits with no intervening application read. First legitimate independent caller after unblock cannot recover the old receipt; unrelated control intact. No cancellation, deletion, clone or auto-reapplication. Any future history restore awaits a separate policy. |
| A511 Outage and privacy | API/data integration, browser failure states | Distinguish healthy empty from unknown required facts without publishing stale/partial results, including directory limit and independent known exclusion. Current authorization and generic error replies use no-store; no body, reference, reason, PII, counts or access hints leak in logs/projection/notice. |
| A512 Restore and current consent | Actual DB/Hono, browser | Clearing an edge does not clear an independent block/hidden state or restore prior cache. An otherwise permitted fresh view can show only currently authorized data, not withdrawn consent or ineligible/hidden content. No raw-row/direct browser path bypasses decisions. |
| A513 Accessible behavior | Actual browser on synthetic fixtures | At 320 and 1440 CSS pixels verify controls, labels, field errors, Tab/Shift-Tab, Enter/Escape, visible focus, deterministic focus after closure/list updates, and non-disclosing announced statuses. Clear stored UI on account or authority changes. |
| A514 Exact evidence and teardown | Review, actual data setup and exact CI | Record exact evidence and independent review; show configuration is synthetic-only, missing gates cannot open surfaces, fixture state is cleaned up and no unrelated access/storage changes or real data/providers, deployment, or notifications occur. |

Real student pilot and the five-person study are separate and not run. No test here substitutes for actual operational decisions or the usability gate.
