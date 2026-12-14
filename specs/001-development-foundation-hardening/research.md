# Research: Development Foundation Hardening

## Workspace and dependency graph

**Decision**: Consolidate nested API workspace and lockfile into the existing root workspace; preserve app manifests and review needed build approvals before moving them. Use frozen installs in CI and clean-checkout verification.

**Rationale**: Root `pnpm-workspace.yaml` already includes apps; API has its own workspace and lockfile, and `apps/api/pnpm-workspace.yaml` contains esbuild build approvals that must not be silently discarded. Root `package.json` pins pnpm 10.25.0.

**Alternatives considered**: Separate API workspace conflicts with one authoritative workspace. Blindly deleting nested configuration risks losing needed build permissions.

## Toolchain and quality

**Decision**: Prefer a common compatible TypeScript 6.0.x, supported Node LTS and compatible current tooling, subject to checking exact resolved versions, engine and peer requirements before implementation. Enable strict mode and diagnose lint errors rather than disabling rules.

**Rationale**: Web declares TypeScript ~6.0.3; API declares ^7.0.2. Current [typescript-eslint support](https://typescript-eslint.io/users/dependency-versions/) is >=4.8.4 and <6.1.0. Frontend configs omit explicit strict mode; API enables it. Compatibility and actual chosen versions are verification tasks, not established results.

**Alternatives considered**: Keep API TypeScript 7 with backend lint despite unsupported parser range; suppress warnings; neither is acceptable without evidence.

## Tests and health contract

**Decision**: Propose Vitest and a DOM-based React component test, plus Hono app.request health-success and unknown-route 404 tests. Register the existing health route on the exported application, keeping the response unchanged; verify transport and proxy separately.

**Rationale**: `apps/api/src/index.ts` currently registers health after server startup, while `apps/api/src/app.ts` exports the testable app. Importing only the latter cannot exercise that route. [Hono testing documentation](https://hono.dev/docs/guides/testing) describes request-level testing. Unknown-route 404 is deterministic and does not invent product validation behavior.

**Alternatives considered**: Import the server entrypoint in tests (opens a listener); assume in-process tests prove the proxy works; add a new business error route solely for testing.

## CI

**Decision**: Run install, lint, typecheck, tests and build on pull requests and pushes to main; make all stage outcomes visible and retain failure status. Test a controlled failure when CI access is available.

**Rationale**: This matches the clarified spec and prevents a skipped or placeholder check from appearing successful.

**Alternatives considered**: One sequential job that hides later stages after a failure; silent pass on zero tests.

## Local configuration and agent skills

**Decision**: Verify running local services separately from inspecting configuration; use non-secret examples, synthetic ignore probes, exact local redirects and documented Hermes skill discovery/load checks. Never run remote destructive operations.

**Rationale**: Existing proxy points `/api` to localhost:3000 while local redirect defaults in `supabase/config.jsonc` refer to port 3000 rather than the Vite frontend's 5173. These must be reviewed, not assumed valid. Hermes [skills documentation](https://hermesagent.com/docs/user-guide/features/skills) distinguishes discovery and loading; this session successfully loaded project skills via `skill_view`.

**Alternatives considered**: Treat config existence as runtime proof, expose private keys via frontend configuration, or assume Codex agent files execute in Hermes.

Runtime, CI and dependency compatibility remain unverified until the approved implementation phase. Local availability blockers are reported, not waived.
