# Private owner-preview response check (QA only)

Use this before connecting the proposed `GET /api/v1/profile/me` to a UI. It checks a **response**, not who is authorized to obtain it. Do not add an endpoint, start a server, or supply real profile data to run it.

## What it catches

Two fictional owners have the same alias and campus but different skills and private bios. A response for the wrong owner can be internally consistent: the preview can exactly match the draft in that same response. This check compares both to the scenario selected **before** the request. Never select the scenario from response fields.

| Preclassified fictional case | Required observation                                                                                                                                                                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `saved-a` / `saved-b`        | The known eligible owner has a saved draft. In these two isolated controls the sharing surface is enabled and all separate issuance conditions hold. The private card gets a nonempty comparison; the never-shared profile stays off. |
| `sharing-held-a`             | Same eligible owner and saved card as `saved-a`. Sharing is independently held. The readable card has `revision: null`; visibility is still off.                                                                                      |
| `read-only-a`                | The caller and owner read are established; the effective mailbox is known not to qualify. The private card is readable with a null comparison.                                                                                        |
| `eligibility-unavailable-a`  | The caller and owner read are established, but mailbox eligibility is unavailable. The owner gets their own card with a null comparison, never `eligible: true`. This fixture also leaves visibility unconfirmed (`unknown`).         |
| `verified-absence`           | Known eligible owner with a verified absent draft, never shared. Both `profile` and `preview` are null.                                                                                                                               |
| `invalid-caller`             | Known rejected caller: HTTP 401 with an error only, no owner state.                                                                                                                                                                   |
| `unavailable-read`           | Owner data cannot be verified: HTTP 503 with an error only, not an empty draft. This is not the same as an unavailable mailbox check after a successful owner read.                                                                   |

Eligibility is not permission to mint an approval comparison, and a comparison is not consent. Visibility is an independent fixture observation; `unknown` is not a universal result of mailbox unavailability. The check never enables sharing.

Each expected response requires JSON and `Cache-Control: no-store`. The card never contains a bio. The checker rejects known synthetic text markers in errors or revisions; this is not a general privacy audit. It does not decode, persist or print revisions.

## Run without a service

From the repository root, with Node 24:

```sh
node --test specs/003-student-eligibility-profiles/fixtures/owner-preview-qa/contract.test.mjs
```

The tests use constructed WHATWG `Response` objects, including deliberately wrong card and error values. In a future **approved isolated** fixture, call `await checkOwnerPreview(caseName, response)` with the actual response; it reads it once. This module has no transport, auth, or storage.

The separate `unmounted-main.mjs` is a historical negative control for main `144dcf9e` (the same API source as `71113a8c`), not a future product test. It calls the real Hono application entirely in process with a synthetic config and throwing transport. Health answers 200, the unsigned Account route answers 401, and the owner-profile route is not registered in this main tree and answers 404 with or without a fixture header. The checker rejects that 404 even for the invalid-caller case. **404 alone does not establish why a request failed.** With the exact main sources and their locked local dependencies already present, from root:

```sh
node --import ./apps/api/node_modules/tsx/dist/loader.mjs specs/003-student-eligibility-profiles/fixtures/owner-preview-qa/unmounted-main.mjs
```

**Evidence boundary.** The contract reference is draft PR 4 at `115327d2`; the independent native DB fixture at `b7859eaf` checked ten database primitives, not this API response. A green checker means the recorded example or negative control behaved as specified. It is not a functional profile route, proof of authenticated identity, live RLS, performance, screen-reader behavior, persistence, or T001/T002/T003/T004 acceptance. Do not wire this into required production CI or change the application or spec branch as part of this QA packet.
