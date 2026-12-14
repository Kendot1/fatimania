# React + Hono foundation setup (Windows PowerShell)

## Local development

Use Node 24.15+ in the 24.x line and pnpm 10.25.0. Run `pnpm install --frozen-lockfile` at the repository root. In separate terminals run `pnpm --dir apps/api dev` and `pnpm --dir apps/web dev`. Stop each process in its own terminal with Ctrl+C. If ports 3000 or 5173 are occupied, identify the listener with `Get-NetTCPConnection -LocalPort 3000,5173 -State Listen` and stop only your own process, or adjust both the API and proxy consistently. If startup hangs or fails, inspect the terminal output and port owners; do not terminate unidentified processes. Run the individual app commands below to isolate the failure.

Run `pnpm run lint`, `pnpm run typecheck`, `pnpm run test`, `pnpm run format:check`, and `pnpm run build` from the root. Formatting covers supported application source and configuration files, root JSON and YAML configuration, and GitHub Actions YAML. `pnpm run format` writes those files. Dependencies, build output, lockfiles, environment files, Spec Kit-managed files, reviewed specifications, documentation, SVG assets, and Supabase's CLI-managed JSONC configuration are intentionally outside this formatting scope; review these separately. Tests run without real student data.

The frontend development proxy forwards `/api` to localhost:3000. Compare `curl.exe http://localhost:3000/api/v1/health` with `curl.exe http://localhost:5173/api/v1/health` to verify both direct and proxied access. Both should return the same health JSON. In PowerShell, `curl.exe` invokes curl rather than the `curl` alias.

Example files in `apps/web/.env.example` and `apps/api/.env.example` contain no credentials. Browser `VITE_` values are public; keep private values on the backend. Never commit real environment files. For local Supabase, start Docker and follow `supabase/README.md`; report unavailable services as blocked, not passed.

Hermes can discover project engineering skills using `skills_list` and load them with `skill_view`, for example `fatimania-spec-review`. `.codex/agents` files are Codex-specific; do not assume Hermes executes them.

## Foundation toolchain compatibility decision

For the foundation work, use Node 24.15 or later within the 24.x LTS line and pnpm 10.25.0. The checked registry metadata for Vite 8.4.0 and its React plugin accepts Node >=22.12; Hono 5 requires >=22.12; ESLint 10.15 accepts >=24; Supabase JS 2.120 requires >=22. Vitest 5.1.2 supports Vite 8 and Node 24, while jsdom 31.3 requires Node >=24.15 on that line. React Testing Library 16.3.3 supports React 19 and needs @testing-library/dom 10.x. typescript-eslint 8.73 supports TypeScript >=4.8.4 <6.1. Prefer TypeScript 6.0.3 for both applications after verifying actual resolution and builds. Prettier 3.10.2 requires Node >=14. Recheck exact resolved peer and engine metadata after installation; do not suppress incompatibility warnings.

Git and Docker Desktop with a running container engine are prerequisites for the applicable workflows; Docker is needed for local Supabase, not the app health check. The apps, proxy, and Spec Kit files already exist: do not re-run scaffold or initialization commands over this repository.

Vite uses strict port 5173 and fails if it is occupied. If changing the frontend origin, review Supabase Auth settings too.

In PowerShell, use `Invoke-RestMethod http://localhost:3000/api/v1/health` and `Invoke-RestMethod http://localhost:5173/api/v1/health` for the direct and proxied smoke checks. They should return the same JSON; this does not verify authentication or production deployment. Record each check as pass, fail, blocked, skipped or unverified; unavailable local infrastructure is a blocker, not a pass.

The environment examples contain comments only; no values are currently required, so copying them is optional. Ignore rules do not remove or revoke an already tracked credential. `pnpm run format` writes the paths listed in the root manifest; review changes before using it.
