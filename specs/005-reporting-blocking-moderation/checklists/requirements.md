# Scope and requirements checklist: Feature 005

**Feature:** [specification](../spec.md) · [plan](../plan.md) · [acceptance](../tasks.md#acceptance-cases)  
**Status:** Review sheet only. No pass or approval is implied. Mark findings explicitly if the candidate changes.

## Context, data and permission

- [ ] C501 Confirm immutable 004 listing owner can be resolved under current authorized project access; 003 directory still only alias/campusCode/skills. No guessed names, member IDs, applicant-target feature or general lookup.
- [ ] C502 Match report receipt to one current accepted request and no member report read; prove ambiguity and privacy without storing extra message/contact/profile evidence.
- [ ] C503 Verify reviewers have current exact case scope, no self-grant, case-party conflict or role-only access; raw rows and all other cases remain denied.
- [ ] C504 Verify both block directions filter before bounding on approved surfaces, independent own controls have caller scope and edge incarnation, and the 004/005 pair witness persists even with no initial edge or intervening read.
- [ ] C505 Verify direct role grants/RLS, generic cache-safe errors, correct UI focus/announcements and no runtime control read from fixture-admin privileges.

## Gate and handoff

- [ ] C506 Record exact 002/003/004 dependency evidence and unpassed gates, permission/concurrency feasibility, user scope choices, invalidation and teardown. Do not promote untested paths or substitute pure-model fixture results.
- [ ] C507 Separate reviewed technical synthetic actions from unresolved live ownership, reporting categories/retention, real moderation/audit/appeals and notice decisions. No production access or activation by this draft.
- [ ] C508 Keep the whole-site usability study and separate pilot approval before admitting real users. No success claim from planning, CI, a merge or the earlier nine reference cases.

## Requirement-to-evidence trace

| Requirement | Mandatory case(s) |
| --- | --- |
| FR-501 Authorized project context | A501–A502, A506 |
| FR-502 Private report and replay | A501, A503 |
| FR-503 Exact independent reviewer | A504–A505 |
| FR-504 Reciprocal suppression | A506–A508, A512 |
| FR-505 Own outgoing control and no revival | A509–A510, A512 |
| FR-506 Durable cross-feature pair fence | A508, A510 |
| FR-507 Default deny, minimization and no-store | A502, A505, A507, A511–A512, A514 |
| FR-508 Accessible controlled interaction | A501, A513 |
| FR-509 Synthetic-only and release hold | A514; T518 and the separate rollout gate |
