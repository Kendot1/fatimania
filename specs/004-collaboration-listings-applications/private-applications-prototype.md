# Feature 004 / Product F-003: private applications prototype

**Status: synthetic contract, not a product implementation or release.** The [product scope](../../docs/product-scope.md), [architecture](../../docs/architecture.md), and project constitution apply. This slice uses seeded project listings; it does not add a publishing screen, public routes, data store, or imports in the production app.

## Fixture boundary

| In-memory test request | Contract under test |
| --- | --- |
| `GET /fixture/projects?campus=<fixture-code>` | An eligible member sees a bounded list of permitted open seed projects. The filter only narrows results. Output is project reference, title, and campus code; not the owner’s account, profile, contact data, or moderation details. |
| `POST /fixture/projects/:projectRef/applications` | Accept only explicit `{ "confirm": true }`. Resolve the applicant from the live server context, never the body or query. The project must currently be open and permitted and owned by another eligible fixture member. First insert yields a receipt; a duplicate under current authority returns the same receipt. |
| `GET /fixture/projects/:projectRef/applications/me` | A current applicant can read only their own permitted receipt. There is no caller-supplied applicant ID. |
| `GET /fixture/projects/:projectRef/applications` | A current listing owner alone sees permitted receipts for that project. A moderation label alone does not grant application access. |

A receipt is only an application reference, project reference, and submitted state. The fixture asks for no message, free text, contact details, applicant alias, identity evidence, or discoverability consent. A listing reference is not a profile identifier or an access grant.

Use normal auth denial for no live caller; known unavailable resources look the same as missing ones. Unresolved required authority returns a generic service error without stale or partial records. Every response on the fixture routes is non-cacheable. Moderation/block policy is an injected visibility decision, not a new case-management or block implementation. The fixture can withhold a prior application when access lapses without deleting it or disclosing a reason. It does not settle historical access or reopening policy.

## Run the focused test

From the repository root after a frozen dependency install:

```sh
pnpm --filter api exec vitest run --environment node test/private-applications.contract.test.ts
```

The isolated harness runs the **real Hono request handler and existing bearer middleware**, with an in-memory Auth response and data fixture. No listener, hosted key, real student, database, or production endpoint is used. The tests verify positive request/receipt readback, denied and unavailable access, strict inputs, one receipt for duplicate submissions, owner/applicant isolation, and redacted visibility changes. The synthetic concurrent submissions prove in-memory behavior only, not database concurrency, session revocation, or provider behavior.

## Before real integration

1. Review the full specification, plan and acceptance cases. Resolve project publishing/lifecycle, which minimum applicant information the owner needs and the applicant explicitly agrees to share, how closure/revocation/blocking affects private history, and retention/deletion. No accept/decline/withdraw transition, DM, email, contact-sharing, or real participant is part of this mock.
2. Reuse Feature 003’s proven server participation decisions, not a profile’s directory opt-in. Use Feature 005’s reviewed moderation/block decisions before discovery or a new write; do not expose report reasons. Use an opaque project reference without changing Feature 003’s no-ID profile cards.
3. In the actual Hono and user-scoped data layer, prove a single permitted submission per applicant/project across concurrent writes, while checking current project/participant/interaction authority in the same transaction. Enforce owner/applicant access, immutable ownership, and safe state changes with default-deny authorization including RLS. Verify ordinary reads, denial and disclosure behavior at both the API and applicable direct-data interface before wiring a browser flow.
4. Exercise the real keyboard-operable app, review the exact candidate, and complete CI, privacy, moderation and rollout gates. A pass here is not hosted acceptance or a production release decision.
