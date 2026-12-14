# Foundation Validation Quickstart

This guide describes future acceptance after implementation and owner review. Commands beyond existing setup are target interfaces, not evidence they currently work. Record each step pass/fail/blocked, output without credentials, environment and date.

## Prerequisites and safe setup

Use the documented compatible Node LTS, pnpm 10.25.0, and local Supabase container prerequisites. Use a clean checkout and synthetic data. Follow the final setup documentation to copy safe example configuration; never print real environment files or credentials. No production services, remote resets or deployment.

## Workspace and checks

1. From repository root run `pnpm install --frozen-lockfile`; verify the root lockfile does not change and only the intended workspace/lockfile is authoritative.
2. Run `pnpm run lint`, `pnpm run typecheck`, `pnpm run test`, and `pnpm run build`. Each must run actual checks for applicable apps and return success only if all pass. Record test counts and component, health and 404 results.
3. In an isolated verification copy, introduce one controlled failing test in each app and verify its command fails; separately verify zero-test discovery fails. Restore the copy afterward. Similarly verify a controlled lint/type failure is reported.

## Running applications and proxy

Run `pnpm --dir apps/api dev` and `pnpm --dir apps/web dev` in separate terminals using the documented instructions. Confirm both applications start and `curl -i http://localhost:3000/api/v1/health` and `curl -i http://localhost:5173/api/v1/health` return the health contract. Verify the latter goes through Vite, not a direct backend request. Stop the processes using the documented method.

## Local Supabase and redirects

Using the final local-only setup documentation and a running container runtime, start and inspect local Supabase; avoid displaying CLI output containing keys. Verify local service availability and configuration. Compare configured site URL and exact redirect URLs against the documented frontend origin and actual callback needs; document findings without claiming an authentication flow was tested. If local prerequisites are unavailable, mark this scenario blocked and the acceptance criterion unmet. Do not reset any remote database.

## Environment, CI and Hermes

- Verify representative synthetic secret paths with `git check-ignore -v`, ensure example files contain no real credentials, and inspect frontend-delivered configuration for private values without printing secrets. Tracked credentials require separate remediation.
- Check CI runs on pull requests and pushes to main and reports install, lint, typecheck, test and build. Verify a controlled failing check in an isolated branch/run if CI access permits; otherwise mark blocked.
- In a Hermes session rooted at the project, use `skills_list` and `skill_view` to discover and load a project skill such as `fatimania-spec-review`; record the result. Do not claim Codex configurations are executable without proof.

See [interface contracts](contracts/foundation-interfaces.md) and [conceptual model](data-model.md).
