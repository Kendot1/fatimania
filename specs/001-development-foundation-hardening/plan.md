# Implementation Plan: Development Foundation Hardening

**Planning status**: Approved by owner on 2026-12-13; approved scope revision on 2026-12-14.

## Design Summary

Use one root pnpm workspace and lockfile, retain app manifests and needed build approvals, and add verified root quality commands, strict TypeScript, frontend/backend lint, real tests, CI, safe configuration and local connectivity checks. Preserve project skills and document Hermes discovery. No product features, deployment, or remote database changes.

## Proposed Technical Decisions

- Prefer compatible TypeScript 6.0.x and an active Node LTS across both apps, after checking exact installed dependency peer ranges and engine requirements. pnpm is pinned to 10.25.0 in the root manifest.
- Use Vitest with a DOM environment and React Testing Library for a component test; use Hono app.request for health success and an unknown-route 404. Verify real startup and proxy transport separately.
- Move health registration from the server entrypoint to the exported Hono app without changing its response. No server listener should start when importing the app for tests.
- Run CI on pull requests and pushes to main. Ensure install, lint, typecheck, tests and build results remain visible on failure and propagate a failing outcome.
- Use synthetic data and safe example configuration; verify ignore patterns, browser exposure, local Supabase availability and redirect settings without remote changes.
- Verify project skill discovery and loading in Hermes; do not imply Codex agent configuration runs in Hermes.

## Owner-approved local infrastructure deviations

On 2026-12-14 the owner approved moving local Supabase ports from the 54320–54329 range to 15420–15429 because Windows reserves the original ports. The owner also approved disabling local Supabase Analytics and its Vector logging service to avoid requiring insecure Docker daemon access. These decisions apply only to local development; they do not change hosted Supabase, product scope, or the requirement to verify the remaining local services. Earlier Vector was observed restarting and unhealthy; its container was subsequently absent, so its exact failure cause was not established. Do not recreate the failure merely to validate this decision.

## Owner-approved development scope revision

On 2026-12-14 the owner superseded the unified development command, custom supervisor, unified failure propagation and coordinated shutdown because they introduced disproportionate complexity. Use independent app commands; retain root quality-command failure propagation and LF formatting policy. No replacement orchestration or infrastructure is authorized.

## Constitution Gates

Pre-research and post-design: conditionally pass against AGENTS.md and the constitution ratified by the owner on 2026-12-13. Keep existing SPA/modular backend stack, security boundaries, strict validation and meaningful tests. Do not weaken rules merely to pass. No governance exception proposed. Owner approved this plan on 2026-12-13; checklist review remains a separate gate.

## Implementation Sequence

1. Recheck preliminary assessment; inspect and preserve needed nested workspace build approvals, then consolidate workspace and lockfiles; verify frozen install on a clean checkout.
2. Diagnose frontend lint failure; establish backend lint, strict frontend TypeScript, formatting and root commands. Confirm failing checks fail using isolated controlled fixtures.
3. Install and configure test tools first. Write and execute the health test to demonstrate its expected failure before moving the route, then require it to pass. Add component and 404 tests; confirm each package fails on zero tests and controlled failures. Verify real frontend/backend startup and health through the proxy.
4. Add safe env templates and credential safeguards, review exact local redirect URLs and verify local Supabase using local-only resources. Record any blockers as unmet.
5. Add CI stages and validate a successful and a controlled failing run when CI access permits. Document Hermes project skill access and execute the quickstart; report each result.

## Deliverables

Plan, research, conceptual data model, interface contract and validation quickstart reside in this feature directory. No tasks or application implementation are created by planning.

## Technical Context

- TypeScript, React/Vite SPA, Hono/Node modular API and pnpm 10.25.0. Verify exact package engine and peer compatibility before choosing final versions.
- Local Supabase PostgreSQL configuration only; no schema changes. Local verification requires a supported container runtime.
- Two application packages. No performance target is specified; runtime checks demonstrate function, not load capacity.
- Synthetic data only; no exposed credentials, production deployment, or remote resets. No product feature implementation.

## Project Structure

`apps/web` and `apps/api` retain application manifests; root owns the workspace and lockfile. Existing project skills remain under `.agents/skills`. CI is planned under `.github/workflows`. Feature documentation resides in `specs/001-development-foundation-hardening`.

## Detailed Implementation Plan

The owner confirmed approval of the constitution ratification, feature specification, and plan on 2026-12-13. On 2026-12-14 the owner approved the targeted development-scope revision; this plan records that approved change. Reviewer checklist markers remain unchanged.

### 1. Workspace and commands

- Modify `package.json`: set `private: true`, retain pnpm 10.25.0 and Supabase CLI, replace the placeholder test, and add `build`, `lint`, `typecheck`, `test`, `format` and `format:check` scripts. Use explicit app filters or recursive commands that fail when required scripts are absent. Document the independent app development commands; the former parallel root development decision is superseded.
- Modify `pnpm-workspace.yaml` and `pnpm-lock.yaml`; remove `apps/api/pnpm-workspace.yaml` and `apps/api/pnpm-lock.yaml` only after inspecting and preserving needed pnpm build approvals, including its esbuild entries. Review the dependency graph and generated lockfile; retain both app manifests and their package-specific dependencies.
- Modify `apps/web/package.json` and `apps/api/package.json` with explicit lint, typecheck and non-watch test scripts; keep each existing build and dev script intact unless required for correctness. Frozen installs must not update the root lockfile.

### 2. TypeScript, lint and formatting

- Modify `apps/web/tsconfig.app.json` and `apps/web/tsconfig.node.json` to enable `strict`, preserving existing bundler, alias and emit settings; fix resulting type errors rather than suppressing them. `apps/api/tsconfig.json` already has strict mode; preserve its NodeNext/output behavior and exclude test files from production builds if needed.
- Current installed compilers: frontend 6.0.3, backend 7.0.2. The published typescript-eslint support range is `>=4.8.4 <6.1.0` as checked during planning. Before any change, inspect exact installed and target versions' peer dependencies, engine requirements and supported ranges for ESLint, TypeScript, Vite, Vitest, React and Hono. Prefer an actually compatible 6.0.x toolchain where possible; do not blindly align packages or silence compatibility warnings. If no common supported set exists, document the incompatibility and stop for owner review.
- Frontend lint reproduced a `react-refresh/only-export-components` error at `apps/web/src/components/ui/button.tsx:57`: `buttonVariants` is exported with `Button`. Search found no current references to `buttonVariants` outside that file. Smallest candidate: stop exporting `buttonVariants` while retaining it locally, after verifying all repository consumers and shadcn generation implications. If external use is needed, extract it to `apps/web/src/components/ui/button-variants.ts` and update imports. Do not globally disable Fast Refresh; test lint and component behavior after the change.
- Preserve `apps/web/eslint.config.js` and React-specific rules. Add `apps/api/eslint.config.js` using appropriate Node globals and compatible existing ESLint/typescript-eslint configuration; declare the required packages where directly used, either shared at root or in the API package after dependency-resolution review. Do not rely accidentally on transitive dependencies.
- Add root `.prettierrc.json` and `.prettierignore`, matching prevailing conventions where practical and excluding generated output, dependencies and lockfiles. Add Prettier as a root development dependency only if not already directly available. Limit formatting changes to touched files; no repository-wide reformat. Ensure `format:check` covers the selected supported files and does not weaken ESLint.

### 3. Tests and health route

- Add Vitest as a development dependency in the applicable packages or a directly declared shared root location, after verifying Vite and Node peer compatibility. Add `@testing-library/react`, `@testing-library/dom` if required by its peer range, and `jsdom` to the web test environment. Add `@testing-library/jest-dom` only if matchers are actually used. No browser test framework is required for this baseline.
- Modify `apps/web/vite.config.ts` without replacing its React/Tailwind plugins, alias, devtools or `/api` proxy; add test configuration there if compatible, otherwise add a minimal `apps/web/vitest.config.ts` that preserves relevant alias/plugin behavior. Add `apps/web/src/components/ui/button.test.tsx` for an accessible rendered button and interaction where applicable.
- Move `/api/v1/health` registration from `apps/api/src/index.ts` to `apps/api/src/app.ts`; preserve the existing JSON fields and HTTP status. Keep `index.ts` as the server entrypoint and prevent listener startup when importing the app.
- Add `apps/api/src/app.test.ts` or an equivalent test path excluded from production compilation: test `GET /api/v1/health` 200 and JSON contract, and a nonexistent route 404 via `app.request()`. This is request integration, not a network/proxy test. Configure Node environment for backend tests. For each app, prove actual discovery, controlled assertion failure and zero-test failure in an isolated copy.

### 4. Environment and local infrastructure

- Add `apps/web/.env.example` and `apps/api/.env.example` with only synthetic placeholders and comments distinguishing public `VITE_` values from server-only values. Do not add pretend required settings that current code does not consume; document prospective settings as optional. Review `.gitignore`, `apps/web/.gitignore`, `apps/api/.gitignore` and `supabase/.gitignore` before narrow changes. Check examples are trackable and synthetic secret paths ignored; ignore rules cannot remove already tracked secrets.
- Inspect `supabase/config.jsonc` rather than replacing it. Current site and redirect defaults refer to 127.0.0.1:3000, while Vite serves on localhost:5173. Review exact scheme, host and port against local development and only configure appropriate local origins; no imagined authentication callback or login implementation. Use local-only Supabase and synthetic data. Never print credentials from CLI output or reset remote databases.
- Preserve `apps/web/vite.config.ts` proxy target and path semantics unless verification proves they require correction. Check both the API's direct health endpoint and the proxied request through Vite; in-process tests do not prove transport.

### 5. CI and documentation

- Add `.github/workflows/ci.yml` for pull requests and pushes to `main`: pinned compatible Node/pnpm, frozen install, lint, typecheck, tests, and build. Structure jobs or conditional steps so each required check is visible and the workflow fails when any check fails. Minimize permissions and do not supply production credentials. A real successful run and a controlled failing run require GitHub access and remain unverified until observed.
- Update `FOUNDATION-README.md` and `docs/react-setup.md` after reading and preserving useful guidance; document actual root commands, safe setup, proxy, Supabase prerequisites, failure/stop behavior and Hermes access. Existing docs contain Codex-specific instructions; identify them as such rather than claiming Hermes executes them. Preserve `.agents/skills/`; document discovery with `skills_list` and loading with `skill_view`, verified in the actual project session. Do not change user-level Hermes configuration.

### Verification and rollback

1. Run frozen install; lint, typecheck, tests, format:check and build. Record actual counts and results. Perform controlled test-failure/zero-discovery checks in an isolated copy where applicable.
2. Verify the independent frontend/backend startup, direct health endpoint and proxied health response. Confirm local Supabase availability and configuration, redirects, synthetic configuration safety, and Hermes discovery; record blocked outcomes as unmet.
3. Review rollback, lockfile changes and approval gates. Before commit, obtain owner review of the checkpoint; after approval, verify a fresh checkout of that exact revision and its latest GitHub Actions results. Blocked, skipped, or unverified acceptance criteria remain unmet; do not declare the feature complete while mandatory criteria remain outstanding.

Before implementing the foundation feature, preserve untracked work and record a recoverable baseline of tracked files, lockfiles and workspace approvals. Review generated lockfile changes. If consolidation fails, restore the exact pre-change manifests and workspace configuration together; do not run destructive Git commands over user work. Revert changes by reviewed file/hunk, keep existing local env files untouched, and never reset remote data. Roll back the health route together with its tests if its external response changes unexpectedly.

## Complexity Tracking

No governance violations or extra architectural layers proposed.
