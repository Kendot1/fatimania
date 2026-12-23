# Profile API contract (draft)

T002 design for [Feature 003](../spec.md), based on draft PR #4 at `153a4fea` and the documented Auth Core merge `999f59f`. The synthetic defaults below are delegated engineering decisions for this review candidate, not separately owner-approved fields or completed feasibility. Accept and merge Feature 002, review this contract and the acceptance matrix, then run the T003 feasibility gate before using any of these routes. The narrower Auth Core milestone alone does not change T001. No call to a held ordinary settings route is needed for the draft; any proposed supported isolated provider transition must be approved and proven at T003.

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
  preview: { card: Card; revision: PreviewRevision | null } | null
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
| `GET /api/v1/directory/profiles` | `DirectoryQuery` → 200 `Directory` | Independently eligible viewer and targets, current target opt-in, campus-only filter. A cap of 20 in the synthetic review candidate; no IDs, totals, other filters or public details. Viewer need not publish. |

Return 400 for invalid submitted shapes/campus, 401 for no live authenticated caller, 403 for known denied participation, 409 for stale preview approval or a missing/replaced saved draft revision, and 503 when required authority cannot be established. Return no directory data on denial, outage or disablement. A response may report owner visibility as unknown only when owner access itself is independently established.

Proposed error boundary for review: when live caller and owner read are independently verified but eligibility is unavailable, return only that caller's successfully read draft and safe unavailable gate states; eligibility can never be true for an unavailable gate. If required caller authority or the data read cannot be established, return 503 without owner/directory data; known invalid sessions return 401. A known ineligible or disabled directory returns no list data. Never substitute an empty draft or confirmed off state for an unknown read.

**Caller proof is not a school-mailbox result.** Preserve the confirmed-account boundary of Feature 002. Its generic 401 can also result when a provider 200 lacks a valid confirmed-subject shape; it is not independent proof of token revocation or a school-mailbox verdict. A confirmed ordinary caller outside the school allowlist may still read and preview their own draft, opt out, or confirm deletion at its current revision, but cannot edit, enable or browse. Without independently established caller authority return no protected payload; do not loosen 002 or infer owner access from an HTTP 200. T003 must establish the known-rejection versus indeterminate-authority distinction at both boundaries. The affected route stays closed if it cannot.

**A readable card is not approval.** For a live owner with verified access to a saved draft, the private preview may show only the three card fields even when that owner cannot currently enable sharing. In that case return the card with `revision: null`; never mint an approval revision or accept null for enable. A verified absent draft has `preview: null`. If authorized access to the draft cannot be established, return no owner payload, not an empty preview. A current non-null revision still requires separate explicit opt-in and all live write-time checks.

T002 engineering decision for this candidate: a live caller opting out with no saved draft gets 200 owner state with no profile or preview and verified `off`. Allocate no profile, consent or grant, and never reuse an earlier instance. Opt-out of an existing draft advances the consent-write generation even when already off. Confirmed explicit opt-out remains `off`; do not derive `suspended` merely from a nonzero generation. A previously shared card invalidated by known authority loss stays suspended until reviewed fresh consent; unresolved eligibility may be `unknown` for an independently live owner. Failure to establish the caller yields no owner data.

Use the existing complete saved-draft contract; ordinary Auth and browsing eligibility do not require creating a profile. NFC-normalize and trim plain text before shared strict validation and persistence. For the current draft, length means Unicode code points and duplicates mean equal normalized labels (preserve display case). Require alias 1–50 and one supported synthetic campus to save, with 0–10 distinct skills of 1–32 characters. The existing bio is optional, unset by default, owner-only, and limited to 280 characters. No empty card publication. Reveal only the approved alias, campus and skills in preview and directory. Use one versioned fictional two-campus catalog and reserved synthetic domains now. Any later real catalog or domain needs independent approval; the default real allowlist is empty, campus is self-reported and never proof of eligibility, and old consent does not transfer.

## Independent authority and consent

- Use the current trusted, provider-confirmed effective address and an exact configured domain. A pending replacement never qualifies or replaces the old still-effective address. Grant activity is evaluated at server time, with a finite expiry and independent operator authority. Adult self-attestation is distinct from the grant, and is not age verification. Absent, negative, or unavailable evidence fails closed.
- Keep raw rows owner-only and eligibility/grants private; verify live caller binding at both the Hono and actual data interfaces. A narrow directory operation checks both parties and projects only approved fields. No routine service-role bypass, unrestricted direct read, or claim of verified enrollment.
- Store approval against the exact current saved shared-field, authoritative eligibility, and consent-policy revisions. Track every invalidating authority transition, even without a read: grant expiry/reissue/revocation, attestation change, effective confirmed mailbox replacement and governing policy change. A restored eligibility result alone must not restore consent. If continuity cannot be proved, suspend or close the path, not just its UI. Use supported durable transition evidence, not final scalar equality; if an effective mailbox or policy returns to its prior value, no previously invalidated approval revives. Preserve owner-only operations only when their own live authority and data read are established.
- A preview revision binds the caller, saved profile instance, shared-card revision, eligibility and consent-policy revisions, and a separate server-owned **consent-write generation**. For enable, compare the preview's generation to current state, then advance it and store approval against the resulting generation in the same transaction. For opt-out, advance it and clear approval without requiring a preview, even if the profile is already off. An earlier enable cannot undo a later opt-out even when the card and eligibility are unchanged. An effective alias/campus/skills edit suspends sharing; a bio-only edit preserves consent. Refetch authoritative state after a stale or unknown response; do not retry automatically.
- An owner deletion compares the confirmed saved-draft revision to the live owner's current draft in the delete transaction. The revision changes on edits and is never reused after recreation; missing or stale revision fails closed with no deletion. Refetch after an ambiguous response; a replacement needs fresh confirmation. Confirmed Auth-account deletion removes that person's profile, skills, consent, invite and attestation and leaves a second fixture unaffected. Ordinary profile deletion retains invite and attestation.

## Verification and narrow slices

1. **T001–T004:** Record accepted/merged auth SHA; review contracts and isolated fixture design. Require T003 proof of live authorization, direct-data denial and transition detection with no intervening read. If blocked, keep the affected route closed.
2. **US1 / M01–M04:** Synthetic mailbox × invite × attestation combinations and self-only status/attestation. Existing auth remains unchanged. No directory.
3. **US2 / M05–M07:** Private owner draft, exact preview, validation, stale-delete/recreation protection and dependency cleanup. No sharing.
4. **US3 / M08–M10/M13:** Bounded synthetic directory and consent; test expiry/reissue, decline/reaffirm and effective-mailbox replacement while nobody reads, late enable after already-off opt-out, shared and bio-only edits, stale preview, and lost response. Require fresh preview and opt-in after a lapse. Complete M11–M12 and the unchanged technical review and CI gates before merge.

Owner direction: no participant testing for any feature until the full website is complete, even with fictional data. T025/SC-003 is **DEFERRED / NOT RUN**, with the unchanged measured 4-of-5 requirement mandatory before admitting real users, not a feature merge gate. Technical synthetic checks are separate. Real discovery also needs separate rollout approval, confirmed domain and operations, retention, and reporting/blocking/moderation. No hosted changes in these slices.
