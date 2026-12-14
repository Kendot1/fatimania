# Supabase

Local Auth uses `http://localhost:5173` as its site URL. No additional callback URLs are configured; review exact callback needs when authentication is specified. After changing local configuration, restart the local stack as documented by the CLI; configuration review alone does not verify a login flow. Do not print CLI status output containing local keys or connect this workflow to a remote project.

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

## Local-only setup and verification

From the repository root, install the workspace with `pnpm install --frozen-lockfile`, start Docker Desktop, and confirm the engine responds with `docker info --format '{{.ServerVersion}}'`. Check the installed project CLI with `pnpm exec supabase --version`. If Docker is unavailable, start or repair Docker Desktop and record local Supabase verification as blocked.

After checking for port conflicts and confirming that any existing local project data should be preserved, run `pnpm exec supabase start`. This command is local-only, but may download images, create containers and apply local migrations. Its output can contain local credentials: do not paste it into logs, chat, or issue reports. Do not use `--ignore-health-check` to claim a successful verification.

Check local service health with `docker ps --filter "name=supabase_" --format "table {{.Names}}\t{{.Status}}"` and inspect the `fatimania` containers' status. The current local configuration uses API port 15421, database port 15422, and Studio port 15423. Analytics is disabled, so its Vector container is not expected. A running container alone does not establish that every service or login works. The CLI `pnpm exec supabase status` targets local containers but displays keys; if used, keep its output private. Report only service names, health and errors after removing sensitive values. If startup or health checks fail, record the blocker rather than a pass.

The owner approved the 15420–15429 local port range because Windows reserves the original range, and disabled local Analytics/Vector to avoid requiring insecure Docker daemon access. These settings do not change hosted Supabase. Docker may publish local services on all host interfaces; use an appropriately restricted network or host firewall. Storage's separate vector setting is not the Analytics logging service.

When finished, `pnpm exec supabase stop` stops this local project and normally preserves its data. Do not use `--no-backup` (deletes local volumes) or `--all` (affects other projects). Never link a remote project, reset a remote database, or deploy as part of this procedure. Use synthetic data only.

## Redirect review

`config.jsonc` sets the site URL to exactly `http://localhost:5173`, matching Vite's configured origin, and `additional_redirect_urls` is empty. `127.0.0.1` and other ports are different origins. An authentication flow and callback path have not been specified: decide exact callback URLs when that feature is reviewed, rather than adding a wildcard or inventing one. Restart the local stack after configuration changes; a configuration review is not an authentication test.

For details, see the [local development guide](https://supabase.com/docs/guides/local-development) and `pnpm exec supabase --help`.
