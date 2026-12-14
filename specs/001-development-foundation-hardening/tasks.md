---
description: "Development Foundation Hardening implementation tasks"
---

# Tasks: Development Foundation Hardening

**Input**: `specs/001-development-foundation-hardening/spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/foundation-interfaces.md`, and `quickstart.md`.

**Gate**: Explicit owner approval of the plan and reviewer evaluation of `checklists/foundation.md` are separate gates; neither is implied by the other. The implementation agent must not automatically mark reviewer-owned items complete. Unchecked checklists require the explicit proceed decision specified by `/speckit-implement`. No product features, production deployment, real student data, or remote resets.

**Format**: `[P]` indicates tasks that can run concurrently after their dependencies, without editing the same files. Story labels identify the spec's user stories. Conceptual model entries are not database fields and require no schema or migrations.

## Approved scope revision (2026-12-14)

The owner approved independent frontend and backend development commands in place of a custom supervisor, unified failure propagation and coordinated shutdown, because the complexity outweighs current value. T031 and T035 are superseded, not passed. Development-related portions of T010, T024, T030, T032, T036 and T037 now refer to independent commands; root quality failure propagation remains in scope. The owner approved pushing the checkpoint; no merge was authorized. `foundation/hardening` now points to exact approved revision `510686eeeb6397ac749b3f1960ec23f22b8f4fbf`.

## Phase 1: Setup

- [X] T001 Acknowledge owner approval recorded in `specs/001-development-foundation-hardening/spec.md` and `plan.md`. The independent reviewer gate for `checklists/foundation.md` remains separate; the implementation agent must not automatically mark reviewer-owned items complete.
- [X] T002 Inspect Git status and preserve a recoverable baseline for `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `apps/api/pnpm-workspace.yaml`, and `apps/api/pnpm-lock.yaml`, including untracked work; do not read or copy real environment files.

## Phase 2: Foundational prerequisites

- [X] T003 Inspect declared and resolved package peer/engine ranges in `package.json`, `apps/web/package.json`, and `apps/api/package.json`; document compatible Node, pnpm, TypeScript, lint and test versions in `docs/react-setup.md`, stopping for owner review if no supported combination exists.
- [X] T004 Consolidate `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `apps/api/pnpm-workspace.yaml`, and `apps/api/pnpm-lock.yaml` into the root workspace, preserving necessary esbuild build approvals and both application manifests; verify frozen install from a clean checkout.

## Phase 3: User Story 1 — Consistent workspace (P1)

**Goal**: One reproducible workspace with strict, meaningful root quality commands.
**Workspace-only checkpoint**: Frozen install preserves the root lockfile; workspace ownership, lint and typecheck can be assessed. This is not full story acceptance. Full US1 acceptance includes independent startup and the US2 root test command, and requires each documented command to perform its stated function; quality commands propagate failures.

- [X] T005 [P] [US1] Enable strict mode in `apps/web/tsconfig.app.json` and `apps/web/tsconfig.node.json`, preserving existing options and correcting resulting errors; retain strict backend configuration in `apps/api/tsconfig.json`.
- [X] T006 [P] [US1] Investigate references to `buttonVariants` and fix `apps/web/src/components/ui/button.tsx` by removing its unused export or extracting it when required; preserve the global Fast Refresh rule in `apps/web/eslint.config.js`.
- [X] T007 [P] [US1] Add `apps/api/eslint.config.js` with Node globals and compatible existing lint rules; preserve frontend rules in `apps/web/eslint.config.js` without global suppressions.
- [X] T008 [P] [US1] Add `.prettierrc.json` and `.prettierignore` with a narrowly defined formatting scope and existing style, avoiding generated files and broad reformatting.
- [X] T009 [US1] Add directly declared compatible lint, formatter and TypeScript dependencies as needed in `package.json`, `apps/web/package.json`, and `apps/api/package.json`; update `pnpm-lock.yaml` after T003 and T004.
- [X] T010 [US1] Add private root package and build, lint, typecheck, test, format and format-check commands with required script/failure behavior; document independent development commands in `docs/react-setup.md` and retain app dev scripts in `apps/web/package.json` and `apps/api/package.json`.
- [X] T011 [US1] Validate strict type and lint failures with controlled isolated fixtures and document workspace commands and recovery in `docs/react-setup.md`; record outcomes without modifying existing env files.

## Phase 4: User Story 2 — Trust automated checks (P1)

**Goal**: Real component and API checks and visible CI quality results.
**Independent test**: Component, health-success and 404 cases run; controlled failing assertions and zero discovery fail per app; CI stages report failures.

- [X] T012 [US2] Add compatible Vitest, React Testing Library and DOM environment dependencies and non-watch per-app test scripts to `apps/web/package.json`, `apps/api/package.json`, and `pnpm-lock.yaml`, avoiding optional matcher packages unless used; coordinate after T009–T010.
- [X] T013 [US2] Configure frontend test environment in `apps/web/vite.config.ts` or `apps/web/vitest.config.ts`, preserving the existing plugins, alias and proxy; configure backend Node tests without including tests in `apps/api/tsconfig.json` production output. Edit `apps/api/tsconfig.json` only after T005 is complete.
- [X] T014 [P] [US2] Create `apps/web/src/components/ui/button.test.tsx` covering accessible button behavior; after T012–T013, establish that the test is discoverable and its assertions can fail.
- [X] T015 [P] [US2] Create `apps/api/src/app.test.ts` for the health response contract and unknown-route 404 in `specs/001-development-foundation-hardening/contracts/foundation-interfaces.md`; after T012–T013, execute the health test and demonstrate its expected failure before route reorganization.
- [X] T016 [US2] Move the existing health route from `apps/api/src/index.ts` to `apps/api/src/app.ts`, preserving status and JSON response while keeping server startup out of app imports; rerun the health test from T015 and require it to pass.
- [X] T017 [US2] Validate actual test counts, controlled assertion failure and zero-discovery failure for both app scripts in `apps/web/package.json` and `apps/api/package.json` using an isolated verification copy.
- [X] T018 [US2] Add `.github/workflows/ci.yml` for pull requests and pushes to main, reporting frozen install, lint, typecheck, test and build outcomes with failure propagation and minimal permissions; no production secrets.
- [X] T019 [US2] Observe successful and controlled failing runs of `.github/workflows/ci.yml` when CI access is available; record blocked status instead of claiming success otherwise. Final PR Actions run 49265029822 passed all required checks for the exact approved commit, recorded below. Prior controlled failing-check evidence remains from the isolated draft PR run below.

## Phase 5: User Story 3 — Configure and verify local services safely (P1)

**Goal**: Safe examples and independently verified local startup, proxy and infrastructure.
**Independent test**: Follow local setup with synthetic values, compare direct and proxied health responses, review local redirects, and report local Supabase availability or blocker.

- [X] T020 [P] [US3] Create `apps/web/.env.example` and `apps/api/.env.example` with non-secret public/private classifications and optionality as defined in `specs/001-development-foundation-hardening/data-model.md` Environment template.visibility, Environment template.example, and Environment template.required/optional status.
- [X] T021 [P] [US3] Review and narrowly adjust `.gitignore`, `apps/web/.gitignore`, `apps/api/.gitignore`, and `supabase/.gitignore`; validate synthetic secret-file ignore rules and trackable examples without exposing real credentials.
- [X] T022 [US3] Review local origins and exact redirects in `supabase/config.jsonc` against `apps/web/vite.config.ts`, document justified local-only adjustments without inventing authentication callbacks, and preserve all unrelated configuration.
- [X] T023 [US3] Verify local Supabase prerequisites, configuration and availability using `supabase/README.md`; record pass, fail or blocked without printing keys or touching remote projects.
- [X] T024 [US3] Start applications using independent app scripts after T010 and T016; compare direct and proxied health responses using `apps/web/vite.config.ts` and the contract in `specs/001-development-foundation-hardening/contracts/foundation-interfaces.md`.
- [X] T025 [US3] Document safe setup, redirects, startup, proxy and blocker recovery in `docs/react-setup.md` and `supabase/README.md`; inspect frontend configuration for private-value exposure without printing secrets. Setup commands are documented in docs/react-setup.md; the environment templates are comments-only; Supabase README records local-only steps and exact redirect review. Frontend source/config review found no backend-private value references.

## Phase 6: User Story 4 — Hermes project guidance (P2)

**Goal**: Preserve reusable project skills and document verified Hermes usage.
**Independent test**: In the project session, discover and load a project skill and distinguish Hermes guidance from Codex-specific configuration.

- [X] T026 [P] [US4] Inspect and preserve `.agents/skills/fatimania-spec-review/SKILL.md` and sibling project skills; verify discovery via `skills_list` and loading via `skill_view` without altering user-level Hermes configuration.
- [X] T027 [US4] Update `FOUNDATION-README.md` to document Hermes skill discovery, engineering workflow and the non-assumption that `.codex/agents/` files execute in Hermes; reconcile existing Codex-specific guidance without deleting skills.

## Phase 7: Polish and cross-cutting

- [X] T028 Run frozen install, root lint, typecheck, test, format-check and build; remaining quickstart checks are documented per result evidence. Evidence: frozen install reported lockfile unchanged; lint, typecheck, test (web 1/API 2), format:check and build all passed. Fresh independent startup/direct/proxy checks passed per Revision verification. Exact-checkpoint clean checkout and current-revision CI remain pending owner-approved commit.
- [X] T029 Review the scope-adjusted plan, workspace/lockfile impact and owner approval gates; report remaining post-checkpoint steps. Review confirms no dependency/lockfile changes from this revision. Fresh-checkout verification and current-revision GitHub Actions results are owner-approved post-checkpoint checks.

## Revision verification (2026-12-14)

- PASS exact clean Windows checkout at final commit `03a154a1db0d20124ea3ce7ad0fe06b1354e02fa`: `pnpm install --frozen-lockfile`, lint, typecheck, tests (web 1/API 2), format:check and build. Frozen install said lockfile up to date.
- PASS in that checkout: independent API and frontend dev commands started; frontend returned HTTP 200; direct API and Vite-proxied health each returned HTTP 200 with identical contract JSON. The owned servers were stopped.
- PASS LF checkout policy: Git attributes report `eol=lf` for `.gitattributes`, manifests, and feature docs; no CRLF found in checked tracked text files. Global `core.autocrlf` is unset and unchanged; isolated checkout uses only repository policy and local `core.autocrlf=false` to prevent platform conversion. `git status`, tracked diff and staged diff were clean after verification.
- Earlier exact-commit probe before adding `/.gitattributes text eol=lf` found Git for Windows could convert that policy file itself to CRLF. That checkout was disposable; the amended final commit was freshly cloned and all checks above rerun. No global Git configuration changed.
- PASS GitHub Actions for PR #1 on exact approved commit `510686eeeb6397ac749b3f1960ec23f22b8f4fbf`: run 49265029822 https://github.com/Kendot1/fatimania/actions/runs/49265029822 completed successfully. Required jobs `checks (build)`, `checks (format:check)`, `checks (lint)`, `checks (test)`, and `checks (typecheck)` all passed after frozen install. PR #1 remains open against `main`; no merge was performed.
- GitHub added a Node.js 20 deprecation annotation for existing `actions/checkout@v4`, `actions/setup-node@v4`, and `pnpm/action-setup@v4` action versions, forced to run under Node 24. This is a non-blocking annotation; no optional upgrade was made.


## Historical verification evidence (2026-12-14)

- PASS: `pnpm install --frozen-lockfile`, `pnpm run lint`, `pnpm run typecheck`, `pnpm run test`, `pnpm run build`, and `pnpm run format:check` in the existing workspace. Tests: web 1, API 2. This is not a new clean-checkout verification.
- PASS T011/T017: copied 88 eligible files into a separate verification directory and verified each SHA-256 before frozen installation. `pnpm run lint` with an unused variable exited 1; `pnpm run typecheck` with a type mismatch exited 2. Both app test scripts exited 1 for a controlled failing assertion and separately for zero discovery. After removing fixtures, root tests passed (web 1, API 2). Experiments did not change the original tree.
- PASS T019: PR #1 commit `45cfe2859ea61fdab782cf3cbc08826a5c2e369f`, Actions run https://github.com/Kendot1/fatimania/actions/runs/49232135363: frozen install and lint, typecheck, test, build and format-check matrix jobs passed. Disposable draft PR #2 commit `b61fca79c204e84427198c639512c9cf60ab829f`, run https://github.com/Kendot1/fatimania/actions/runs/49232210545: the deliberate API assertion failed with exit 1; other matrix checks passed. Failure remained isolated from `main` and `foundation/hardening`.
- PASS T023 for approved current configuration: local PostgreSQL 17.12 accepted connections; Auth health, REST root, Storage status, Studio and email test UI returned HTTP 200 (Studio after redirects). Database, Auth, Storage and Kong containers reported healthy, REST running without a health check. This is not a login or data-operation test. Owner approved local ports 15420–15429 because Windows reserves the prior range and approved disabling local Analytics/Vector to avoid insecure Docker daemon access. Earlier Vector was restarting/unhealthy; its container is no longer present and the exact cause is unknown. Hosted configuration was not changed. Docker publishes these ports on all host interfaces, so restrict host/network exposure when necessary.
- PASS T024/T030: fresh independent app commands returned frontend HTTP 200; direct and proxied health returned HTTP 200 with matching health contracts. Both owned processes were stopped.
- Historical, superseded supervisor evidence (not acceptance): prior root-command failure-propagation attempts failed to exit promptly; later probe output and manual Ctrl+C claims did not verify clean coordinated shutdown. Supervisor tests and shutdown checks have been removed from acceptance, not passed. Historical port/PID observations describe then-existing processes only.
- Historical clean-checkout investigation: clone at committed revision 1771d42 installed frozen dependencies without tracked changes and lint, typecheck and app tests passed; format:check failed on 24 files in that Windows checkout. It predates this revision and is not current evidence.
- SC-001 and SC-004 are pending exact-checkpoint clean-checkout verification; current working-tree startup and local checks are recorded in tasks.md but do not close those criteria. Feature completion remains pending until all mandatory acceptance evidence, including this verification and CI results, is available.

## Dependencies & Execution Order

- T001–T002 precede T003–T004; T004 blocks all stories. T003 version decisions precede dependency changes.
- US1 establishes workspace and root commands; US2 shares manifests and lockfile, so T012 follows T009–T010. T013 follows T012 and T005; T014 and T015 follow T013, and T016 follows the observed failing health test in T015. US3 proxy verification depends on T010 and T016. US4 documentation is otherwise independent after foundation.
- T005–T008 affect separate files and may run in parallel after T004; T014 and T015 may run together after T013; T020 and T021 may run together; T026 can proceed separately. T005 and T013 must not concurrently change `apps/api/tsconfig.json`. Do not parallelize changes to shared manifests, lockfiles, or `docs/react-setup.md`.
- Example parallel work after prerequisites: US1 T005/T006; US2 T014/T015 after T013; US3 T020/T021; US4 T026 alongside unrelated story files. Integrate shared changes serially.

## Implementation Strategy

Start with setup and workspace consolidation, then US1 as the smallest demonstrable increment. Complete US2 before claiming root test or CI acceptance; complete US3 before claiming local infrastructure acceptance; deliver US4 separately. Blocked, skipped, or unverified acceptance criteria remain unmet; the feature cannot be declared complete while any mandatory acceptance criterion remains unmet (spec NFR-004). Report blockers explicitly. No deployment is authorized.

## Phase 8: Convergence

- [X] T030 Verify independent app startup on documented default ports and compare direct and proxied health responses. Evidence is recorded under Revision verification; no unidentified process was stopped.
- T031 SUPERSEDED (owner-approved scope revision): unified development-command error propagation and coordinated termination are no longer required; not passed.
- [X] T032 Complete and record clean-checkout verification for exact approved revision `510686eeeb6397ac749b3f1960ec23f22b8f4fbf`; frozen install preserved lockfile and all documented checks and independent startup/proxy scenarios passed per Revision verification.
- T033 and T038 CONSOLIDATED into T025.
- T034 and T039 CONSOLIDATED into T028–T029.
- T036 CONSOLIDATED into T024/T030; T037 CONSOLIDATED into T032.
