# Feature 003 data model — draft for T002 review

No SQL, migrations, policy functions, fixtures or implementation are authorized by this draft. See [spec](spec.md), [plan](plan.md), [API contract](contracts/profile-api.md) and [acceptance](tasks.md). Feature 002 must be accepted and merged and the owner must approve the contracts before T003. A narrower Auth Core merge does not automatically satisfy T001.

## Authoritative state and minimum retention

| Record | Minimal decisions to represent | Restrictions and lifecycle |
| --- | --- | --- |
| Auth subject | Existing provider-managed subject and live session; provider-confirmed effective mailbox observed through the approved trusted boundary | No new identity store or email mirror. A pending candidate is not effective. Do not expose addresses or evidence or use client claims as authority. |
| Private invite | Same internal subject, operator-issued active/revoked state, finite trusted expiry and a change witness | Restricted operator authority; API user cannot issue, extend or revive it. No operator product surface added by this design. Synthetic setup only; real cohort operations and retention need separate review. |
| Adult self-attestation | Same internal subject, explicit affirmed/declined/not recorded decision and independent change witness | Caller-only live action; separate from invite. No birthdate, age proof or inferred enrollment. Operator seeding is restricted to an approved synthetic fixture. |
| Domain and campus policy | Exact approved domain allowlist and independent versioned campus code catalog; governing consent policy revision | Real allowlist defaults empty. Exact synthetic domains and fictional campuses in T004. No institutional integration. Campus is self-reported and not an authorization gate. |
| Private profile and skills | Internal owning subject, one saved-draft instance and version, alias, campus, 0–10 normalized skills, optional owner-only bio, shared-card revision | Use the contract's limits and reviewed normalization. Do not expose internal subject/instance or raw rows. Edits advance draft version; effective shared-field changes suspend consent; a private-bio-only edit does not. |
| Consent decision | Owner, exact saved instance/shared-card revision, authoritative eligibility revision, governing policy revision, separate consent-write generation and current approved state with an explicit off/suspended disposition independent of that generation | Default off. Preview compares current state and does not publish. An acknowledged opt-out remains off even when a now-ineligible owner’s version fence advances; do not infer a previous publication from the generation alone. Compare and advance generation atomically on enable, clear approval and advance on accepted opt-out, even already off for an existing draft. Unavailable or discontinuous authority cannot authorize projection. |

No student identifiers, evidence, contacts, DOB, emails or private profile data may be projected to the directory. Output only the exact alias, campus code and skill labels for consenting, independently eligible targets to an independently eligible live viewer. No directory IDs, totals, public details or raw-row access.

## Permission matrix (proposed, to prove at T003)

| Actor / operation | Read own draft/status or preview | Save/edit | Opt out / confirmed delete own draft | Enable / read directory |
| --- | --- | --- | --- | --- |
| Anonymous / invalid / expired / revoked caller | Deny | Deny | Deny | Deny |
| Live owner missing one or more participation gates | Own successfully read data only; safe gate status | Deny | Own only; deletion requires current saved revision and explicit confirmation | Deny |
| Live independently eligible caller | Own only | Own only | Own only with the same confirmation rules | Enable own draft only with current caller-bound preview; directory may be read without being published |
| Unrelated caller | No access to another private draft, grant, attestation or raw row | Deny cross-owner | Deny cross-owner | Authorized directory projection only if independently eligible, with no existence signal for hidden targets |
| Approved fixture operator | Only the narrowly scoped local test setup required for evidence | No ordinary product write for another owner | No ordinary owner action | Cannot use fixture privileges as viewer proof |

Known invalid callers receive no protected data; unavailable live authority fails closed. A valid live owner may still see independently authorized data when eligibility is unknown, but not if their owner read failed or is unverified. Verify actual grants and row-level policy for the user-scoped boundary, not just UI redirects or administrator fixture queries. T003 must prove durable transition continuity; this draft does not assume a provider event is complete, delivered or safely usable.

## Removal

A current saved-draft revision and explicit confirmation are required for profile deletion. Compare the saved instance/version in the delete transaction and do not reuse it after recreation. Profile deletion removes that profile, its skills and consent only. Confirmed Auth-account deletion removes that subject's profile, skills, consent, invite and attestation, while an independent account remains unaffected. Source and cascade ordering, rollback, policy grants and retention require explicit review before any migration or future real operation.
