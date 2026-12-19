# Fatimania Authentication Usability Study Protocol

Status: READY TO RUN; no participant sessions or results have been collected. This protocol does not close T038 or imply success.

## Objectives and criteria

Recruit five or more adult OLFU community volunteers. Test whether the exposed authentication/account flows are understandable and completable without facilitator help. Report the raw numerator/denominator for each threshold; do not generalize beyond this small convenience sample.

- Registration + email confirmation: at least 4/5 independently complete. Median active time under 5 minutes, excluding actual email delivery wait.
- Session sequence: at least 4/5 independently sign in, refresh a permitted page while retaining a valid session, then sign out.
- Recovery: at least 4/5 independently request recovery, set a replacement password using the provided synthetic inbox, and sign in with it.
- Failure recovery: at least 4/5 identify a safe next step after failed sign-in and expired recovery link.
- Comprehension: at least 4/5 self-report that the flows were understandable.

Technical provider acceptance (invalid/expired/replayed/wrong-purpose links, old-token revocation, deletion authorization and both email-change confirmation orders) is evaluated separately; participant sessions do not substitute for those tests.

## Ethics, safety and setup

- Use voluntary informed consent; explain prototype testing, recording choices, withdrawal rights, and that this is not an assessment of participants. Do not collect names with results. Use IDs P01–P05.
- Use disposable synthetic accounts, generated synthetic passwords, isolated local Supabase Auth and local email inbox only. Never ask for personal/institutional credentials or record passwords, links, tokens, student identifiers or real addresses.
- Keep consent records separately under facilitator control. Screen recording is optional and must be separately consented; do not record by default. Prefer observer notes with no sensitive screen capture.
- Do not test or imply settings password change. Email change remains unavailable. Keep matchmaking/discoverability out of scope.
- Confirm localhost web/API/Auth/email inbox routes before each session; verify the test account is disposable and clean up only exact study-created records after confirming ownership. Preserve incumbent records and services.
- Use a neutral facilitator. Read each task verbatim, do not teach the interface; only intervene for safety/accessibility or when the participant asks to stop. Record assistance before giving it.
- Offer keyboard-only and preferred input mode; ask before accommodation. Do not score speed where accommodation changes the expected time; document deviation without identifying details.

## Facilitator script and tasks

Opening: “We are testing the interface, not you. Please think aloud as you go. I may stay quiet so I don’t guide you. You can pause or stop at any time. Please use only the test account and synthetic password provided.” Start timer when task starts; pause and separately record inbox-delivery wait.

1. Registration: “Create an account using the test email and password provided. Confirm it using the local test inbox and return to the app.” Observe field discovery, password guidance, confirmation message, time, assistance and independent completion.
2. Sign-in/session: “Sign in to the account. Refresh the page, then sign out.” Observe completion and whether user correctly perceives session persistence and sign-out.
3. Recovery: “You can no longer use the account’s current password. Recover access using the test inbox, choose the replacement password provided, then sign in again.” Do not record either password. Observe the separate email wait.
4. Failure next-step: show a pre-generated synthetic failed-sign-in state. Ask: “What would you do next?” Do not ask for credentials.
5. Expired-link next-step: show a pre-generated expired recovery-link state. Ask: “What would you do next?” Do not trigger real actions or use a participant-owned account.
6. Comprehension: ask “How understandable were these account flows?” Record the participant’s brief answer or yes/no self-rating. The criterion counts only explicit self-report as understandable.

Close: thank participant, ask whether anything was confusing or uncomfortable, remind them not to share real credentials, confirm withdrawal/data-retention choice, and stop recording if used.

## Data capture template

Complete one row per participant; use `NOT RUN`, `PASS`, `FAIL`, or `ASSISTED`, and describe assistance separately. Active registration time is elapsed task time less email delivery wait.

| Participant ID | Registration+confirmation independent? | Active registration time (mm:ss) | Delivery wait excluded (mm:ss) | Sign-in/refresh/sign-out independent? | Recovery independent? | Next step after failed sign-in appropriate? | Next step after expired recovery appropriate? | Self-reports understandable? | Accommodation/deviation/assistance (non-identifying) |
|---|---|---:|---:|---|---|---|---|---|---|
| P01 | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| P02 | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| P03 | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| P04 | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| P05 | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |

## Analysis template

- Valid participants completed: `N = ____` (must be ≥5; excluded/withdrawn sessions documented without personal identifiers).
- Registration+confirmation independent: `____ / N`; median active time: `____`; delivery wait excluded for each row: yes/no.
- Sign-in/refresh/sign-out independent: `____ / N`.
- Recovery independent: `____ / N`.
- Appropriate next step, failed sign-in: `____ / N`.
- Appropriate next step, expired recovery: `____ / N`.
- Explicit understandable self-report: `____ / N`.
- Deviations, assistance, qualitative observations and safety events: `____`.
- Criteria met: list each criterion and raw count/time; mark unrun, below-threshold or incomplete checks BLOCKED/FAIL, never PASS.
- Facilitator: ____; dates: ____; environment/build SHA: ____; evidence file location: ____ (consent stored separately).

No participant data belongs in this template until actual sessions occur. Preserve raw records securely and delete according to the consent plan.
