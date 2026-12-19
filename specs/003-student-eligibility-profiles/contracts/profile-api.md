# Profile API contract (draft)

T002 design for [Feature 003](../spec.md), based on draft PR #4 at `da4e083`. Not an approval or implementation. Accept and merge Feature 002, review this contract and the acceptance matrix, then run the T003 feasibility gate before using any of these routes.

## Request and response types

```ts
type CampusCode = string // Value from the configured OLFU campus catalog.
type PreviewRevision = string // Opaque, caller-bound, server-issued preview comparison.
type ProfileRevision = string // Opaque comparison for one saved draft instance and version.
type Card = { alias: string; campusCode: CampusCode; skills: string[] }
type ProfileInput = Card & { bio?: string | null }
type Profile = Card & { bio: string | null; revision: ProfileRevision }
type Access = {
  mailbox: 'verified' | 'not_verified' | 'unavailable'
  invite: 'active' | 'inactive' | 'unavailable'
  adult: 'affirmed' | 'declined' | 'not_recorded' | 'unavailable'
  eligible: boolean // Server-derived; never accepted as input.
}
type OwnerState = {
  access: Access
  profile: Profile | null
  preview: { card: Card; revision: PreviewRevision } | null
  visibility: 'off' | 'on' | 'suspended' | 'unknown'
}
type AttestationInput = { affirmed: boolean }
type VisibilityInput = { enabled: false } | { enabled: true; revision: PreviewRevision }
type DeleteInput = { confirm: true; revision: ProfileRevision }
type DirectoryQuery = { campus?: CampusCode }
type Directory = { cards: Card[] }
type ApiError = { error: string }
```

All actions use the live caller identity; no account IDs, grants, roles, eligibility claims or consent in generic profile input. Use strict Zod input and explicit output projection, non-disclosing errors, and `Cache-Control: no-store`.

| Route | Input → successful result | Rule |
| --- | --- | --- |
| `GET /api/v1/profile/me` | none → 200 `OwnerState` | Live owner can read their own draft/status after eligibility loss. |
| `PUT /api/v1/profile/me` | `ProfileInput` → 200 `OwnerState` | All three gates required. One owner row. Save never opts in. |
| `DELETE /api/v1/profile/me` | `DeleteInput` → 204 | Explicitly confirmed owner action for the current saved draft instance/version. Removes profile, skills and consent, not Auth, invite or attestation. |
| `PUT /api/v1/profile/me/adult-attestation` | `AttestationInput` → 200 `OwnerState` | Record only the live caller's explicit decision; never issue, extend or revive an invite. |
| `PUT /api/v1/profile/me/discoverability` | `VisibilityInput` → 200 `OwnerState` | Any live owner can opt out. Enabling needs all three gates and the current saved preview. |
| `GET /api/v1/directory/profiles` | `DirectoryQuery` → 200 `Directory` | Independently eligible viewer and targets, current target opt-in, campus-only filter. Proposed cap 20; no IDs, totals, other filters or public details. Viewer need not publish. |

Return 400 for invalid submitted shapes/campus, 401 for no live authenticated caller, 403 for known denied participation, 409 for stale preview approval or a missing/replaced saved draft revision, and 503 when required authority cannot be established. Return no directory data on denial, outage or disablement. A response may report owner visibility as unknown only when owner access itself is independently established.

Normalize and trim plain-text input consistently in API and database. Alias 1–50 characters, exactly one supported campus, 0–10 distinct normalized skill labels of 1–32 characters, optional bio at most 280 characters. Preview and directory contain only the saved alias, campus and skills. Reuse one versioned catalog from [OLFU campuses](https://fatima.edu.ph/campuses/); campus is self-reported and never eligibility evidence. Synthetic tests use fictional campuses and reserved domains; the real domain allowlist stays empty pending confirmation.

## Independent authority and consent

- Use the current trusted, provider-confirmed effective address and an exact configured domain. A pending replacement never qualifies or replaces the old still-effective address. Grant activity is evaluated at server time, with a finite expiry and independent operator authority. Adult self-attestation is distinct from the grant, and is not age verification. Absent, negative, or unavailable evidence fails closed.
- Keep raw rows owner-only and eligibility/grants private; verify live caller binding at both the Hono and actual data interfaces. A narrow directory operation checks both parties and projects only approved fields. No routine service-role bypass, unrestricted direct read, or claim of verified enrollment.
- Store approval against the exact current saved shared-field, authoritative eligibility, and consent-policy revisions. Track every invalidating authority transition, even without a read: grant expiry/reissue/revocation, attestation change, effective confirmed mailbox replacement and governing policy change. A restored eligibility result alone must not restore consent. If continuity cannot be proved, suspend or close the path, not just its UI.
- A preview revision binds the caller, saved profile instance, shared-card revision, eligibility and consent-policy revisions, and a separate server-owned **consent-write generation**. For enable, compare the preview's generation to current state, then advance it and store approval against the resulting generation in the same transaction. For opt-out, advance it and clear approval without requiring a preview, even if the profile is already off. An earlier enable cannot undo a later opt-out even when the card and eligibility are unchanged. An effective alias/campus/skills edit suspends sharing; a bio-only edit preserves consent. Refetch authoritative state after a stale or unknown response; do not retry automatically.
- An owner deletion compares the confirmed saved-draft revision to the live owner's current draft in the delete transaction. The revision changes on edits and is never reused after recreation; missing or stale revision fails closed with no deletion. Refetch after an ambiguous response; a replacement needs fresh confirmation. Confirmed Auth-account deletion removes that person's profile, skills, consent, invite and attestation and leaves a second fixture unaffected. Ordinary profile deletion retains invite and attestation.

## Verification and narrow slices

1. **T001–T004:** Record accepted/merged auth SHA; review contracts and isolated fixture design. Require T003 proof of live authorization, direct-data denial and transition detection with no intervening read. If blocked, keep the affected route closed.
2. **US1 / M01–M04:** Synthetic mailbox × invite × attestation combinations and self-only status/attestation. Existing auth remains unchanged. No directory.
3. **US2 / M05–M07:** Private owner draft, exact preview, validation, stale-delete/recreation protection and dependency cleanup. No sharing.
4. **US3 / M08–M10/M13:** Bounded synthetic directory and consent; test expiry/reissue, decline/reaffirm and effective-mailbox replacement while nobody reads, late enable after already-off opt-out, shared and bio-only edits, stale preview, and lost response. Require fresh preview and opt-in after a lapse. Complete M11–M12 and the unchanged technical review and CI gates before merge.

Owner direction: no participant testing for any feature until the full website is complete, even with fictional data. T025/SC-003 is **DEFERRED / NOT RUN**, with the unchanged measured 4-of-5 requirement mandatory before admitting real users, not a feature merge gate. Technical synthetic checks are separate. Real discovery also needs separate rollout approval, confirmed domain and operations, retention, and reporting/blocking/moderation. No hosted changes in these slices.
