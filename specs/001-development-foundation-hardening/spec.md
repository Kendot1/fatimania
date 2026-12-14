# Feature Specification: Development Foundation Hardening

**Feature Branch**: None created (current branch: `main`)

**Created**: 2026-12-13

**Status**: Approved by owner on 2026-12-13; targeted development-scope revision approved on 2026-12-14.

**Input**: Establish a stable, maintainable, secure, testable development foundation before product features; no implementation in this specification phase.

## Clarifications

### Session 2026-12-13

- Q: When should automated quality checks run? → A: On pull requests and pushes to main.

### Owner-approved scope revision (2026-12-14)

The owner approved removing the custom development supervisor, unified development failure propagation, and coordinated Ctrl+C shutdown because their complexity is disproportionate to current needs. Independent documented frontend and backend commands replace the unified development command. Root quality-check failure propagation remains required. Superseded requirements and tasks are not passes. The owner authorized proceeding despite the three unchecked requirements checklist items; the two technology-specific items are accepted exceptions, and outcome verification remains open pending evidence. Reviewer-owned markers remain unchanged.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Run a consistent workspace (Priority: P1)

A contributor installs and runs both applications from one documented workspace, using consistent quality checks and a shared dependency record.

**Why this priority**: A reproducible workspace is the basis for all further development.

**Independent Test**: From a clean checkout, follow the documented setup and execute the independent development commands and root quality commands.

**Acceptance Scenarios**:

1. **Given** a clean checkout and documented prerequisites, **When** a contributor installs dependencies, **Then** both application manifests resolve through one authoritative workspace and one root lockfile.
2. **Given** the installed workspace, **When** the contributor runs the documented independent development commands and root build, lint, typecheck, and test commands, **Then** each performs its stated task; the root quality commands report errors through a nonzero exit status.
3. **Given** a known lint violation or type error, **When** its relevant quality check runs, **Then** the check fails without suppressing the rule merely to pass.

### User Story 2 - Trust automated checks (Priority: P1)

A contributor receives reliable local and continuous integration feedback before changes are merged.

**Why this priority**: Passing placeholder checks would give false confidence in future changes.

**Independent Test**: Run the suite and CI on a clean checkout; introduce a temporary controlled failing test in an isolated verification copy.

**Acceptance Scenarios**:

1. **Given** the established test suite, **When** tests run, **Then** at least one frontend component test and backend API integration tests execute, including a health success and an appropriate failure scenario.
2. **Given** a deliberately failing test, **When** local tests or CI run, **Then** the relevant check fails. A test command that discovers zero tests must not report success.
3. **Given** a change submitted for CI, **When** automated checks execute, **Then** installation, lint, typecheck, tests, and build are checked with failures visible.

### User Story 3 - Configure and verify local services safely (Priority: P1)

A contributor follows setup instructions with safe configuration examples, starts the applications and local infrastructure, and verifies the communication path without real student data.

**Why this priority**: Unsafe defaults and unverified connections block reliable development.

**Independent Test**: Follow documented local setup with synthetic configuration and exercise the health request through the frontend development proxy.

**Acceptance Scenarios**:

1. **Given** a clean checkout, **When** the contributor follows setup instructions, **Then** frontend and backend start and the frontend reaches the backend health endpoint through the development proxy.
2. **Given** local infrastructure prerequisites, **When** the contributor follows the local Supabase verification procedure, **Then** its configuration and local availability are verified, or an actionable blocker is reported without claiming success.
3. **Given** example configuration, **When** a contributor inspects it and the frontend's public configuration, **Then** examples contain no credentials and backend-private values are not exposed to the browser.
4. **Given** local authentication redirect settings, **When** they are reviewed against documented local origins and callback needs, **Then** intended URLs and any required changes or unresolved decisions are recorded without implementing authentication.

### User Story 4 - Use project guidance with Hermes (Priority: P2)

A contributor uses Hermes with preserved project engineering skills and understands the limits of other agent configurations.

**Why this priority**: Project guidance remains reusable without assuming incompatible tooling works.

**Independent Test**: Follow the documented Hermes skill-discovery procedure in the project and verify project skills are accessible.

**Acceptance Scenarios**:

1. **Given** the project engineering skills, **When** a contributor follows the Hermes instructions, **Then** the skills can be discovered and their instructions loaded.
2. **Given** Codex-specific configurations, **When** documentation describes agent usage, **Then** it does not claim Hermes executes them without verified support.

### Edge Cases

- Missing prerequisites: identify the missing tool or runtime and direct the contributor to its documented setup; affected checks remain blocked until it is available.
- Unavailable local Supabase: report local service unavailability and direct the contributor to the documented local startup and container-runtime checks; its acceptance criterion remains unmet until verified.
- Occupied ports: identify the conflicting local port and direct the contributor to stop the conflicting process or configure matching application and proxy ports; startup verification remains blocked until resolved.
- Missing required configuration: affected startup or verification reports an actionable error without printing credentials.
- Nested workspace or stale lockfile: reproducibility verification identifies conflict instead of silently choosing another dependency graph.
- Empty test discovery, a failing assertion, lint violation, or type error: the relevant check fails.
- Unsupported TypeScript/tooling combination: record evidence and choose a compatible supported combination rather than hiding warnings or disabling rules.
- Invalid or overly broad redirect URL: flag it for correction; do not test against a remote or production service.
- Existing tracked secret or accidental exposure: report and handle through an approved remediation process; ignore rules alone cannot untrack or revoke a credential.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Maintain one authoritative pnpm workspace and one shared root lockfile while preserving application-specific manifests; mark the root package private.
- **FR-002**: Document independent frontend and backend development commands, root build, lint, typecheck, and test commands, prerequisites, and local setup. Root quality commands MUST run their stated checks across applicable applications and propagate failures.
- **FR-003**: Enable TypeScript strict mode in applicable application configurations; investigate frontend, backend, and tooling TypeScript compatibility and document the supported decision and evidence.
- **FR-004**: Resolve the existing frontend ESLint failure, establish backend ESLint, and maintain consistent formatting; do not disable quality rules merely to pass checks.
- **FR-005**: Establish minimal automated frontend component and backend API integration testing. Include the health endpoint success and at least one appropriate failure case; test commands MUST execute real tests and fail on zero discovered tests.
- **FR-006**: Establish CI checks for dependency installation, lint, typecheck, tests, and builds on pull requests and pushes to main, with failed steps reported as failures.
- **FR-007**: Provide safe environment templates separating frontend public values from backend private values. Templates MUST contain no real credentials; private values MUST NOT appear in frontend-delivered configuration.
- **FR-008**: Prevent accidental credential commits through appropriate ignore rules and documented safeguards; verify representative synthetic paths. Existing tracked credentials, if found, require separate remediation and MUST NOT be printed.
- **FR-009**: Verify React and Hono startup, frontend-to-backend health communication through the development API proxy, and local Supabase configuration and availability; document commands, results, and blockers.
- **FR-010**: Review and document local authentication redirect URLs against the intended local origins and callback requirements, without implementing student authentication.
- **FR-011**: Use Hermes as primary engineering assistant; preserve reusable project engineering skills and document how Hermes discovers and loads them. Do not claim Codex-specific configuration is executable by Hermes without verification.

### Non-Functional Requirements

- **NFR-001 Reproducibility**: A clean checkout using documented prerequisites MUST install from the root lockfile without changing it and run the documented checks.
- **NFR-002 Security**: Use synthetic data only; do not expose credentials in examples, output, browser configuration, or repository changes. No remote database reset or deployment without explicit approval.
- **NFR-003 Maintainability**: New tools or dependencies MUST have a documented need; retain useful existing rules rather than weakening checks to obtain a pass.
- **NFR-004 Observability**: Each verification MUST report pass, fail, blocked, skipped, or unverified with its command and actionable reason. Blocked, skipped, or unverified acceptance criteria remain unmet; the feature MUST NOT be declared complete while any mandatory acceptance criterion remains unmet.

### Key Entities *(include if feature involves data)*

- **Workspace configuration**: Authoritative project membership, package manifests, shared dependency lock, and root commands.
- **Environment template**: Non-secret example configuration classified as frontend-public or backend-private.
- **Verification result**: Check name, command or procedure, outcome, and any blocker.
- **Project skill**: Reusable engineering guidance discoverable by Hermes.

### Dependencies and Constraints

- Node.js, pnpm, and the prerequisites for local Supabase must be documented; local infrastructure verification depends on their availability.
- Existing React/Vite frontend, Hono backend, pnpm workspace, and Supabase project configuration are the starting point. Preserve the modular monolith and user-scoped authorization direction; do not add product authentication.
- The constitution was ratified by the owner and the plan reviewed and approved on 2026-12-13; checklist review remains a separate gate.
- Student authentication, verification, profiles, community feed, matchmaking, marketplace, messaging, generative AI, production deployment, and actual student data are out of scope.

### Assessment Evidence

The foundation feature assessment is pending; no implementation verification is claimed here.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On one clean checkout, the independent development commands and documented root quality commands work as described; install preserves the root lockfile and only one workspace and lockfile remain authoritative. Root quality commands propagate their check failures; development servers are started and stopped independently.
- **SC-002**: One frontend component test and two backend API integration cases, including health success and failure, execute; a controlled failing test and zero-test discovery both fail their checks.
- **SC-003**: CI reports results for all five quality stages: install, lint, typecheck, test, and build; a controlled failing check makes CI fail.
- **SC-004**: One documented local verification confirms both application startups, proxied health communication, local Supabase availability and configuration, and redirect review, with every blocker explicitly recorded instead of counted as success.
- **SC-005**: Synthetic credential-file paths are ignored, example files contain no credentials, and inspection confirms no backend-private value is exposed in frontend configuration.
- **SC-006**: A contributor following the documentation can locate and load at least one project skill using Hermes and identify which configuration values are public versus private.

## Assumptions

- The selected deterministic API failure scenario is an unknown route returning HTTP 404, as specified in `contracts/foundation-interfaces.md`.
- Local Supabase uses local-only test configuration and no real student data; authentication redirect review does not imply an end-to-end login flow.
- Verification uses supported local tooling and CI access. If prerequisites are unavailable, the owner receives a blocker and the corresponding success criterion remains unmet.
- No changes to application behavior beyond foundation verification and necessary error handling are implied.
