# Implementation Plan: Feature 005 first safety slice

**Status:** Review-only draft, technical and operational gates open. No code, migrations, hosted use or deployment authorized.  
**Scope source:** [spec](spec.md), [contract](contracts/safety-api.md), [data model](data-model.md), [tasks](tasks.md) and [review choices](research.md).

## Summary

Deliver a small synthetic journey once the prerequisites are proven: report a currently permitted project without sharing reporter/case status, privately block its resolved owner in either direction, allow explicit owner-only unblock without restoring application history, and let one independently authorized reviewer view its minimal case. This is a proof of cooperation between the existing features, not a replacement eligibility system, production moderation queue, notification product or pilot.

## Technical context

| Area | Proposed approach |
| --- | --- |
| Stack | Preserve the React/Vite/TypeScript SPA, React Router and existing accessible controls; one Hono/Zod modular API and user-scoped Supabase Auth/PostgreSQL/RLS. Node 24 and existing pnpm lock. No additional dependency, service, connector, hosted action, background worker or external message. |
| Product module | After review only, one API safety module for actions and scoped reads, narrow shared pair-policy boundary between existing 003/004 reads and 005; corresponding web feature dialogs, own controls and restricted reviewer state. Do not register speculative 003 directory targeting, new 004 project-detail discovery or general report/status routes. |
| Trust | Actual live 002 session proof, accepted current 003 participation and consent, accepted immutable 004 object and visibility, exact case grant, canonical durable pair fence, independent DB enforcement. Direct-data permission is not implied by Hono, a mock or privileged fixture setup. Deny until necessary proof is available. |
| Tests | Test-first unit/component, in-process Hono, disposable actual Auth/API/PostgreSQL RLS, two-connection transactional tests, actual browser with synthetic data and exact-head quality checks. Reuse preexisting prototype results only as reference evidence. No production provider or human study here. |

## Constitution check

| Gate | Check |
| --- | --- |
| Scope and identity | Independent student-led, no institutional verification, official affiliation or impersonation. Only approved existing project context, no alias lookup or directory identifier, and no expansion to feed, DM, applicant actions or public reporting. |
| Privacy and safety by default | Minimal shapes, ordinary members never read reports, exact-case reviewed scope, no autoplay/selection that sends or discloses, private per-owner controls; protected surfaces stay closed on missing evidence. |
| Reversible and accessible | Confirm deliberate actions, honest uncertainty, known own control removal only, keyboard/focus and responsive paths, no disclosures in toasts or announcements. Do not reverse another actor's block or mint new consent. |
| Security and validation | Live trusted server authority and user-scoped persistence; explicit grants, RLS and deny unknown dependencies. Independent tests must prove context privacy, reciprocal projection and durable concurrent writes. |
| Release integrity | Keep real discovery, contact, actual data, safety operations and rollout off; explicitly list remaining provider, retention, operations and human study gaps. Current judgment: conditional planning only, no implementation GO. |

## Dependencies and sequence

1. **G501 exact review:** Preserve the recorded Feature 002 held hosted acceptance; private/draft changes are not accepted product. Reconcile Feature 003 T001/T003 and real consent/data feasibility. Bind to 003 drafts and 004 prototypes for review now, but do not start product work with synthetic authority injected into any live path. Require the exact reviewed 004 project/ownership/visibility/history boundary and safe isolated server-owned listing context. The closed 004 core may be proven in isolation; final shared-flow acceptance for both features follows in G504, not a circular requirement to release 004 before 005.
2. **G502 contract and feasibility:** Review exact reason, endpoints, role and data decisions, verify genuine pair identification without a directory handle, scope no-context surfaces closed, and confirm the same durable pair fence and history witness for 004 and 005. Approve separate empty disposable local environment and pending policy decisions appropriate to technical-only fixtures. Record exact schema/grants, active dependencies, revocation and scoped-authority evidence. Never reuse hosted or incumbent LAN stack. No routine service or root access; inability to enforce defaults or continuity is NO-GO.
3. **G503 first implementation after G501/G502:** First harden shared authority and test seams without opening real routes. Build strict report transaction/receipt, narrow assigned case view, then block/own controls and integrated directory/collaboration enforcement together before promoting any covered path. Triage remains viewing only. Two developers maximum on this repo’s active work, one owner per file, separate review roles or sequentially schedule when needed. Keep one dedicated branch and draft until checks; no parallel writers to 003/004 dependencies.
4. **G504 technical acceptance:** Named synthetic cases in [tasks](tasks.md), relevant unit/API/direct DB/actual browser evidence, exact tree and workflow results, scoped approvals, verified fixture cleanup and independent privacy/UX review. Issue an explicit PASS/FAIL/BLOCKED/NOT RUN ledger. Report known out-of-scope historical surfaces as disabled, not passed. Merge only if accepted and conditions met; no merge or rollout based solely on green CI or the PR #5 pure contract.
5. **G505 separate real-use decision:** The synthetic first slice by itself does not fulfill product F-004 operational moderation. Require named safety assignment/coverage, escalation/appeal and permitted moderation actions, privacy/retention and abuse safeguards, any separately scoped basic notices, approved live safety integration, and full-site pre-pilot usability evidence. Preserve study after full application completion and before any real invitation. No launch or institutional claim is implied.

## Proposed structure and interaction

```text
specs/005-reporting-blocking-moderation/   # docs and isolated fixtures only in this draft
apps/api/src/modules/safety/              # future reviewed route/service/repository boundary
apps/web/src/features/safety/             # future listing action dialogs, own controls, assigned case
supabase/{migrations,tests}/              # future only after exact authorization and isolation
```

Use the accepted current project list to show deliberate Report and Block actions, no directory controls without approved context. One clear action per dialog, dedicated cancel, plain statements about the recipient/audience and no automatic outcome/status claims. After block or revoke refetch authorized data and remove obsolete cached UI; restore focus to a still-present safe control, not the removed card. Reviewer view separates permissions, generic unavailable and loading, with no default real target or free-form content. Test 320/1440 CSS pixels, useful keyboard and visible focus, safe announcements, reduced motion and errors.

Prefer a reviewed shared pair primitive and narrow projections over a generic policy platform. A scheduling/DB mechanism that cannot prove no-edge races and durable no-read transitions is not an exception; affected paths stay disabled. No checkbox is checked by this plan.
