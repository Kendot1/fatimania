# Feature Specification: Authentication and Account Management

**Feature Branch**: `feature/002-authentication-account-management`

**Created**: 2026-12-14

**Status**: The owner approved the [internal Auth Core milestone](#owner-approved-internal-auth-core-milestone); its technical acceptance is pending. The targeted native email-change revision and conditional architecture approval remain in effect for full Feature 002. Security guarantees require the plan's go/no-go; task list review precedes production implementation.

**Input**: Owner's Feature 002 authentication and account management description.

## Clarifications

### Session 2026-12-15 — owner-approved revision

- Q: What authentication foundation and revocation approach should planning use? → A: Retain native Supabase Auth, independent backend and data-boundary authorization, and investigate documented live-session validation; close unnecessary direct access by default. Do not build custom token or session systems without further approval.
- Q: How should sensitive account actions be protected? → A: Use native current-password enforcement for settings password changes, supported email recovery, application-level current-password reauthentication for email change with its direct-provider bypass explicitly acknowledged, and trusted server-side reauthentication plus explicit confirmation for permanent deletion.
- Q: What email-change lifecycle is required? → A: Require native confirmation of both addresses and keep the existing address effective until completion. Supersede universal cross-device completion, custom supersession, and immediate all-session invalidation; document and verify actual behavior. If unsuitable, recommend deferral rather than custom identity infrastructure. Password-reset and deletion security remain unchanged.

### Session 2026-12-14

- Q: What happens to signed-in sessions after a password change in account settings? → A: End all other sessions and keep the current session signed in.
- Q: What does permanent account deletion remove in this feature? → A: Permanently delete account authentication data and access; address future feature data separately.
- Q: How does a signed-in user reauthenticate before a sensitive account action? → A: Provide the current password for each password change, email change, and account deletion.
- Q: What happens when a second email-change request is made? → A: The former custom supersession requirement is superseded by the owner-approved native-provider behavior revision; no custom replacement guarantee is required.
- Q: Who may register using an email address? → A: Anyone with a valid email address may register; student eligibility is separate.
- Q: What minimum password rule applies to registration, password changes, and recovery? → A: At least 12 characters with no mandatory character categories.
- Q: How should sign-in handle an unconfirmed email without revealing account existence? → A: Give the same generic sign-in error and offer confirmation resend to everyone.
- Q: What happens to sessions after email change? → A: The former all-session invalidation and cross-device guarantees are superseded by the owner-approved native-provider behavior revision. Exact native session behavior is unverified; do not promise it to users until verified.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Register and confirm email (Priority: P1)

A visitor registers with email and password and confirms ownership without gaining student-verified status.

**Why this priority**: Account creation and email ownership establish an accessible identity.

**Independent Test**: Register a synthetic account and complete confirmation without student verification.

**Acceptance Scenarios**:

1. Given valid registration details using any valid email address, when submitted, then next steps for confirming email are shown and student-verified status is not granted; an institutional email is not required.
2. Given a valid confirmation authorization, when used, then the email is confirmed and the outcome and route to sign in are shown.
3. Given invalid input, when submitted, then actionable field feedback is accessible and the password is not disclosed.
4. Given expired, invalid, used, or wrong-purpose confirmation authorization, when used, then confirmation fails and a new message can be requested.
5. Given an existing email or delivery failure, when registration or confirmation is requested, then the response avoids revealing account existence and gives safe next steps without claiming delivery.

### User Story 2 - Sign in and sign out (Priority: P1)

A user signs in, retains a valid session across refreshes, accesses permitted account functionality, and signs out.

**Why this priority**: Users need reliable access and a way to end their session.

**Independent Test**: Sign in with a confirmed synthetic account, refresh a permitted page, sign out, and attempt access again.

**Acceptance Scenarios**:

1. Given a confirmed account and valid credentials, when the user signs in, then a permitted authenticated page is available.
2. Given a valid session, when a permitted page is refreshed, then the user remains signed in.
3. Given an authenticated user, when they sign out, then the current session ends and protected functionality is unavailable through that session.
4. Given invalid credentials, when sign-in is attempted, then a generic error does not identify the incorrect credential or reveal account existence.
5. Given no valid session, when a protected page or operation is requested directly, then access is denied without returning protected account data; the page offers sign-in.
6. Given an expired or revoked session, when a protected action is attempted, then access is denied and the user is asked to sign in again.
7. Given an unconfirmed account, when sign-in is attempted, then authenticated access is denied until email confirmation; the same generic sign-in error is shown as for invalid credentials and a confirmation-message request is available to everyone.

### User Story 3 - Recover a password (Priority: P1)

A user requests a recovery message and sets a new password using valid recovery authorization.

**Why this priority**: Users need to regain access without exposing account existence.

**Independent Test**: Request recovery for a confirmed synthetic account, reset the password, and sign in with the new password.

**Acceptance Scenarios**:

1. Given any syntactically valid email, when recovery is requested, then the same acknowledgement appears regardless of account existence.
2. Given valid recovery authorization, when an acceptable new password is submitted, then the password changes and a success outcome and sign-in route are shown.
3. Given expired, invalid, used, or wrong-purpose authorization, when reset is attempted, then the password does not change and a new recovery request is available.
4. Given a completed reset, when sign-in is attempted, then the old password is rejected and the new password is accepted for a confirmed account.
5. Given a password shorter than 12 characters, when submitted, then reset is not applied and actionable feedback is shown. A password of at least 12 characters is not rejected solely for lacking uppercase, lowercase, digits, or symbols.
6. Given existing sessions on multiple devices, when password recovery succeeds, then all previously existing sessions lose access to protected functionality and sign-in is required again.

### User Story 4 - View and manage account information (Priority: P2)

A signed-in user views their account information and manages controls approved for this feature.

**Why this priority**: Users need a clear account view without introducing profile workflows.

**Independent Test**: Inspect a synthetic account, exercise approved controls, and attempt cross-user access.

**Auth Core**: Scenarios 1–2 and 8–9 remain mandatory. Scenarios 3–7 and 10–11 cover the deferred signed-in settings changes and remain required for full Feature 002.

**Acceptance Scenarios**:

1. Given a signed-in user, when the account screen opens, then their registered email and confirmation status are shown, but their password is not.
2. Given a user trying to inspect or modify another account, when the request is made, then access is denied without disclosing the other user's information.
3. Given a signed-in user who successfully reauthenticates, when they submit an acceptable new password, then the password changes, the old password is rejected, the new password can be used to sign in, all other existing sessions lose access, and the current session remains signed in.
4. Given failed or absent reauthentication or an invalid new password, when a password change is attempted, then the password remains unchanged and appropriate feedback is shown.
5. Given a signed-in user who completes application-level current-password reauthentication, when they request an email change, then native confirmation is required at both the existing and new addresses; only after both confirmations does the new address become effective, with clear outcome feedback.
6. Given an email change awaiting either confirmation, when the account is viewed or sign-in is attempted, then the existing email remains effective. Missing, invalid, expired or consumed confirmation cannot itself complete the change; the user receives safe provider-supported recovery guidance.
7. Given failed or absent reauthentication or an invalid or unavailable new email, when an email change is attempted, then the registered email remains unchanged and safe feedback is shown without revealing another account's existence.
8. Given a signed-in user who successfully reauthenticates, when they explicitly confirm permanent deletion, then the account and its authentication data are permanently deleted, access is invalidated, and later authentication and protected requests using that deleted account are denied.
9. Given deletion is cancelled, explicit confirmation is absent, or reauthentication fails, when deletion is attempted, then the account remains unchanged and the user is informed of the outcome.
10. Given a pending email-change request, when the user requests another, then the interface follows verified native provider behavior and explains any pending or rejected state without promising custom supersession.
11. Given email-change completion, when the user returns to the application, then the interface reflects the actual provider session state and offers sign-in if required; it does not claim that all devices were signed out.

### User Story 5 - Accessible authentication flows (Priority: P2)

A user navigates authentication and account screens on mobile or desktop using a keyboard or assistive technology, with clear feedback.

**Why this priority**: Account access must not depend on device size or pointer use.

**Independent Test**: Navigate primary flows at mobile and desktop widths with a keyboard; inspect labels, focus and feedback.

**Acceptance Scenarios**:

1. Given mobile or desktop, when navigating the flows, then controls remain readable and operable without horizontal scrolling at tested widths.
2. Given keyboard navigation, when moving through forms, then focus is visible, logical, and all controls are operable.
3. Given loading, success, validation failure, or service failure, when the state changes, then understandable feedback and a next action are provided; controls have accessible names and field errors are associated with inputs.
4. Given an authentication screen, when another flow is needed, then clearly labelled navigation is available.

### Edge Cases

- Duplicate registration or unknown recovery email: equivalent responses do not reveal account existence.
- Delivery failure or service unavailability: do not claim delivery or success; give safe retry guidance without revealing account existence.
- Expired, invalid, used, or wrong-purpose authorizations: deny the action and allow a new appropriate request.
- Repeated submissions or retries: avoid unintended duplicate actions and do not portray unknown outcomes as success.
- Session expiry during a protected action: deny protected access and explain sign-in is needed. Email-confirmation behavior when the initiating session expires follows supported provider behavior and is not assumed to work across devices.
- Refresh while session status is being established: show loading rather than protected content or a false signed-out state.
- Multiple sessions after reset: end all sessions that existed before the reset; subsequent protected requests from them are denied.
- Failed, missing, or expired reauthentication for password change, email change, or deletion: deny the change and offer a safe retry.
- If either email-change confirmation is missing, invalid, expired or consumed, the change cannot complete from that link alone; keep the existing email effective until both confirmations complete and provide safe recovery guidance. Provider handling of replacement requests is not assumed.
- New email invalid or unavailable: do not change the account or disclose another account's existence.
- Deletion cancelled or not explicitly confirmed: retain the account. Repeated deletion requests or connectivity interruption must not claim an unconfirmed outcome; completed deletion prevents old sessions and credentials from accessing the deleted account.
- Missing inputs, unacceptable passwords, or connectivity interruption: provide guidance and do not claim unconfirmed success.
- Confirming email alone never grants student-restricted access.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Visitors MUST be able to register with any valid email address and password without an institutional email or proof of student eligibility; required fields and password rules MUST be communicated and invalid input explained. Passwords for registration, password change, and recovery MUST contain at least 12 characters; uppercase, lowercase, digits, and symbols are not individually required.
- **FR-002**: Provide email confirmation and a way to request another message. Only valid, unexpired, unused authorization for that purpose may confirm email.
- **FR-003**: Users with valid credentials and confirmed email MUST be able to sign in; unconfirmed accounts MUST be denied authenticated access until confirmation. Unconfirmed-account and invalid-credential attempts MUST receive the same generic sign-in error, without identifying the failed credential or account existence; a confirmation-message request MUST be available to everyone.
- **FR-004**: Valid sessions MUST survive page refresh; users MUST be able to sign out of their current session.
- **FR-005**: Protected pages and operations MUST deny unauthenticated, expired, or revoked sessions. Protected backend operations MUST independently validate authentication; client navigation restrictions alone are insufficient.
- **FR-006**: Users MUST be able to request recovery by email and set a new password only with valid, unexpired, unused authorization for that purpose. After reset, the old password MUST cease to authenticate and all previously existing sessions MUST end.
- **FR-007**: Registration, confirmation requests, and recovery requests MUST avoid revealing account existence in visible responses. Errors MUST NOT expose passwords, session information, or private account data.
- **FR-008**: Signed-in users MUST be able to view their registered email and confirmation status and manage their own password, email, and account deletion as specified in FR-014 through FR-016. The application requires current-password reauthentication for each sensitive action; native enforcement for email changes is not guaranteed. Auth Core retains account viewing and permanent deletion; only the two signed-in settings changes are deferred.
- **FR-009**: Users MUST NOT view or manage another user's account information without authorization.
- **FR-010**: Registration and confirmation MUST NOT grant student-verified status or student-restricted access. Do not collect student-verification evidence.
- **FR-011**: Interfaces MUST provide navigation between relevant flows, labelled controls, validation, loading states, and understandable success and failure feedback.
- **FR-012**: Interfaces MUST support mobile and desktop, keyboard operation, and assistive technology; field errors MUST be associated with inputs.
- **FR-013**: Collect only email, password, and information necessary for authentication and account management; do not require profile or student eligibility information.
- **FR-014**: A signed-in user MUST be able to change their password after successful reauthentication. Invalid input or failed reauthentication MUST leave the password unchanged; after success the old password MUST NOT authenticate, the new password MUST authenticate, all other existing sessions MUST end, and the current session MUST remain signed in. Deferred, not passed, for Auth Core; required for full Feature 002.
- **FR-015**: The account interface MUST require current-password reauthentication before requesting a native Supabase email change with confirmation of both current and new addresses. The existing address MUST remain effective until both confirmations complete. Invalid, expired or consumed links MUST NOT be accepted as new confirmations. Show clear pending, success and failure feedback without disclosing another account’s existence. The application-level reauthentication check is not necessarily enforced by direct provider requests. The interface MUST follow verified native session and request behavior; universal cross-device completion, custom supersession, and immediate all-session invalidation after email change are not required. If native behavior cannot deliver an appropriate secure user experience, defer the email-change interface for owner consideration instead of constructing custom confirmation infrastructure. Deferred, not passed, for Auth Core; required for full Feature 002.
- **FR-016**: A signed-in user MUST be able to permanently delete their account after successful reauthentication and explicit confirmation. Cancellation, failed reauthentication, or missing confirmation MUST leave the account unchanged. Completed deletion MUST permanently delete the account and its authentication data, invalidate access, and prevent subsequent authentication using the deleted account. Deletion of data introduced by future features is to be specified with those features.

### Non-Functional Requirements

- **NFR-001 Privacy and security**: Protect credentials, authorizations, and session information from unauthorized disclosure and use. Do not display passwords in account details or secrets in errors.
- **NFR-002 Authorization**: Enforce access independently on the server and, where applicable, at the data-access boundary under the constitution; verify denial and cross-user cases.
- **NFR-003 Accessibility and responsiveness**: Provide visible focus, keyboard access, accessible names and field-error associations; test at 320 and 1440 CSS pixel widths.
- **NFR-004 Resilience**: Distinguish pending, success, failure, and unknown outcomes. Do not claim delivery or success without confirmation; provide safe guidance.
- **NFR-005 Visual identity**: Use a consistent Fatimania identity and layout across flows, with student-community-oriented language; visual direction is subject to owner review.
- **NFR-006 Safe verification**: Use synthetic data in development and testing. No production deployment or remote database reset is authorized.

### Key Entities *(include if feature involves data)*

- **Account**: Authentication identity, email, confirmation state, and credentials, separate from student verification and profiles.
- **Authenticated session**: Time-limited authorization associated with an account, which can expire or be ended.
- **Confirmation authorization**: Purpose-limited, expiring means to confirm ownership of an account email.
- **Recovery authorization**: Purpose-limited, expiring means to reset an account password.

### Scope Boundaries and Dependencies

- Full Feature 002 scope: email/password registration, email confirmation, sign-in, sign-out, session continuity, recovery, access enforcement, account information, signed-in password and email changes, and permanent account deletion.
- Out of scope: OLFU student verification, profiles and onboarding, discovery, feeds, collaboration boards, private messaging, marketplace, administrative dashboards, social authentication, multi-factor authentication, account deactivation, active session management interfaces, account restoration, AI, and unrelated foundation work.
- Confirmation, recovery, and email changes depend on accessible email delivery; production delivery remains undecided. No institutional email access or OLFU integration is assumed.
- During technical planning, verify how session invalidation is enforced across application and data-access boundaries; do not assume either boundary rejects invalidated sessions without evidence.
- The ratified constitution and repository architecture constraints govern later planning; the architecture document is labelled proposed. Reporting, blocking, and moderation remain prerequisites for a real-user pilot, not deliverables here.
- Foundation Hardening records an approved scope revision and historical checkpoint and CI evidence in `specs/001-development-foundation-hardening/tasks.md`. Local infrastructure health was observed, but no end-to-end authentication was tested. Historical results do not verify this feature or the current environment.
- Owner review of this specification and clarification decisions precedes planning; the owner conditionally approved the technical architecture. The task list must be reviewed before production implementation, and the plan's security feasibility go/no-go remains mandatory.

### Owner-approved internal Auth Core milestone

The owner approved a smaller internal merge milestone, not acceptance of the full feature. Auth Core includes registration, email confirmation and resend, sign-in and current-session sign-out, session continuity and authorization, password recovery/reset, caller-bound account information, and reauthenticated permanent account deletion. All technical requirements for these flows remain mandatory, including fail-closed denial, actual provider/application evidence, privacy, and browser accessibility. Valid recovery must still end all pre-existing sessions. Actual hard deletion still requires trusted current-password verification, explicit confirmation, and denial of prior sessions and credentials.

Only signed-in password change in Account settings (FR-014) and signed-in email change (FR-015) are deferred, not passed. This extends only to their portions of FR-008 and SC-007, SC-008, and the associated settings scenarios and tasks. Keep the controls and mutation endpoints unavailable in the ordinary application. The email-change callback must remain inactive, with a safe sign-in fallback rather than any provider operation. Test-only seams do not constitute exposure or acceptance. Password recovery/reset and registration email confirmation are not deferred.

Complete the retained technical acceptance on the merge candidate before any internal merge. The settings work is tracked in [T062](tasks.md#owner-approved-auth-core-scope-and-follow-up) and remains required, with its own supported-boundary evidence and review, before full Feature 002 acceptance or any real-user release. An Auth Core merge does not by itself satisfy another feature's prerequisite for accepted Feature 002; review that dependency separately with the owner. This decision does not authorize deployment, production changes, or real-user access.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a moderated test with at least five participants using synthetic accounts and available email, at least 4 of 5 complete registration and confirmation without assistance; target a median under 5 minutes excluding email delivery time.
- **SC-002**: At least 4 of 5 participants sign in, refresh a permitted page without losing a valid session, and sign out without assistance.
- **SC-003**: At least 4 of 5 participants complete password recovery without assistance; all tested expired, reused, invalid, and wrong-purpose authorizations fail safely.
- **SC-004**: In the acceptance matrix, 100% of tested unauthenticated, expired-session, cross-user, and email-only student-restricted attempts are denied without protected information being returned.
- **SC-005**: At 320 and 1440 CSS pixel widths, all primary flows are operable without horizontal scrolling; all controls can be reached and operated by keyboard with visible focus.
- **SC-006**: At least 4 of 5 participants identify the next action after failed sign-in or expired recovery, and at least 4 of 5 rate the experience understandable.
- **SC-007**: In the acceptance matrix, password change and account deletion succeed only after their required reauthentication and confirmation; the account interface requests current-password reauthentication before email changes. Tested missing or failed reauthentication, missing confirmation, cancelled deletion and invalid email confirmations do not change effective account information through the application. All tested prior sessions and credentials are denied after completed deletion. For Auth Core, the deletion, reauthentication, explicit confirmation, cancellation, and prior-access requirements for deletion still apply in full; only checks specific to signed-in password or email change are deferred.
- **SC-008**: Using disposable accounts in the approved hosted development environment, verify both native email confirmations are required, the existing address stays effective until completion, and expired, invalid and consumed links are rejected. Record actual provider session and device behavior without asserting an unverified all-session or cross-device guarantee. If native behavior cannot meet the revised security and user-experience requirements, defer the interface for owner review. Deferred, not passed, for Auth Core; both confirmation orders and the remaining native behavior checks are required for full Feature 002.

### Owner-approved usability timing (2026-12-19)

Complete the website before bringing in real users. The moderated portions of SC-001, SC-002, SC-003, and SC-006 are deferred to pre-pilot, before any real-user access. They are not run or passed, and their participant counts and thresholds are unchanged. This deferral does not block the internal Auth Core merge after its retained technical acceptance, nor does the study deferral waive any technical criterion, including the negative recovery cases in SC-003.

### Approved scope revision

The owner approved retaining native Supabase Auth and replacing the previous email-change cross-device, custom supersession, and all-session invalidation guarantees with verified native behavior. Application-level email-change reauthentication is not necessarily enforced by the provider; this is an explicit security trade-off, not a verified provider guarantee. Password recovery and account-deletion security requirements are unchanged. No custom identity or confirmation infrastructure is approved.

## Assumptions

- Participants have access to their email inbox and an internet-connected modern browser; delivery time is excluded from the task-time target.
- Email confirmation is distinct from proof of student status. No official university affiliation is implied.
- Account management is separate from student verification and student profile management; neither is created or changed by these controls.
- Success targets are proposed, not observed results. The small usability sample is an early-stage check, not a statistically representative study.
