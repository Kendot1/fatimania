# Proposed: protect private drafts from stale saves

**Review only.** [Draft PR #4 at `c10b315`](https://github.com/Kendot1/fatimania/blob/c10b315bee23aa721c8c91eb34723fbeab084e91/specs/003-student-eligibility-profiles/contracts/profile-api.md) already binds deletions to a saved instance/version. Ordinary saves still take only profile fields. A stale form must not restore a deleted bio or overwrite a newly created draft.

Keep `PUT /api/v1/profile/me` and its 200 owner response. Require one of:

```ts
type Save =
  | { kind: 'edit'; revision: ProfileRevision; values: ProfileInput }
  | { kind: 'create'; revision: EmptyRevision; values: ProfileInput }
```

- **Edit:** use the existing opaque `profile.revision`. In one transaction, update only the matching owner, immutable instance and current draft version, then advance the version. Never turn an edit into an insert. A recreated draft gets a different comparison, even at the same numeric version with identical text.
- **Create:** an independently eligible owner whose draft is verifiably absent gets an opaque `createRevision`; otherwise it is null. In one transaction, create only if the caller’s observed absence is still current and consume that comparison. A later confirmed deletion establishes a **different** absence. Two concurrent submissions cannot both create. Email, alias, client-supplied identity and consent-preview tokens are not comparisons.
- **Failure:** check current caller and eligibility first. Keep 401 for known invalid caller, 403 for known ineligible save and 503 for indeterminate authority. Missing/malformed input gives 400. A well-formed but unusable comparison gives generic 409/no-store: no private payload, hint about other accounts or change to data, revision or consent. Both API and direct data boundaries must enforce it. Saving does not publish; the existing shared-field versus bio-only consent rules stay intact.
- **Recovery:** on conflict show “Your draft changed. Reload it before saving.” On a lost response say “We couldn’t confirm this save. Reload to check.” Refetch owner state. Never automatically retry, prefill old contents into a missing/replacement draft, or claim an earlier save succeeded just because text matches. A fresh create/edit is a deliberate owner action; discard stale form state on account switch.

**What exists:** PR #4’s saved-instance/version comparison can protect edits. The [native QA fixture](https://github.com/Kendot1/fatimania/blob/b7859eaf783793815e31b1784742821c5ff1ba1d/specs/003-student-eligibility-profiles/fixtures/native-postgres/schema.sql#L63-L85) has these draft fields but no surviving per-owner absence generation. “Create if absent” alone cannot distinguish two empty states separated by create/delete. Proposed default: a minimal account-scoped lifecycle generation that survives profile deletion, retains no content or consent, and is erased with the account. Reading absence or opting out with no draft must not create a profile or consent record. If retention or enforcement cannot be approved and proved, **hold creation** rather than weakening the condition. No storage design is approved here.

Fifteen symbolic cases matched these rules, including old edits against absence/replacement and old create against a later absence. That is design evidence only: no app, database or hosted acceptance; T001, formal T002 approval and T003 remain open.
