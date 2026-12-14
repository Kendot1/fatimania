# Foundation Interface Contracts

These are target contracts for implementation review, not claims of current verification.

## Health endpoint

- `GET /api/v1/health`: unauthenticated, returns HTTP 200 and JSON `{"status":"ok","application":"Fatimania","service":"API"}`; preserve existing behavior in `apps/api/src/index.ts`.
- Unknown API route: HTTP 404; no exact error body is required. Do not expose secrets.
- Vite proxy forwards `/api` to the local API without changing the path. Both direct and proxied health responses must agree. Current configuration is in `apps/web/vite.config.ts`.

## Workspace commands

Run `pnpm --dir apps/api dev` and `pnpm --dir apps/web dev` independently. Root `build`, `lint`, `typecheck`, and `test` provide their named functions across applicable applications and propagate errors. Non-watch tests execute actual tests and fail on zero discovery. Document how to stop development processes and configure required local values.

## Continuous integration

On pull requests and pushes to `main`, execute frozen install, lint, typecheck, test and build. Surface each stage's outcome and report failure if any required stage fails. No remote services or production secrets are required for baseline checks.
