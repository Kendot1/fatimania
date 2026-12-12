# React + Hono foundation setup (Windows PowerShell)

Use a current supported Node.js LTS (Vite requires at least 20.19 or 22.12 on those release lines), Git, pnpm, PowerShell 7, uv, and Docker Desktop for local Supabase. For a new repository only:

```powershell
mkdir fatimania
cd fatimania
git init
pnpm init
New-Item -ItemType Directory -Force apps
@'
packages:
  - 'apps/*'
  - 'packages/*'
'@ | Set-Content -Encoding utf8 pnpm-workspace.yaml
pnpm create vite apps/web --template react-ts
pnpm create hono@latest apps/api
```

For Hono choose the nodejs template and pnpm if asked. For an existing repository, preserve files and history and scaffold only missing app folders; don't run creation commands over existing apps. Add root ignores for node_modules, dist, .env and .env.* (except .env.example), and review nested generated ignores before committing. Set the root package private if it will not be published.

```powershell
pnpm install
pnpm --dir apps/web add react-router @supabase/supabase-js zod @tanstack/react-query
pnpm --dir apps/api add @supabase/supabase-js zod
pnpm add -Dw supabase
pnpm exec supabase init
```

Run `pnpm exec supabase start` once Docker is running. Follow the official shadcn Vite existing-project guide to configure Tailwind and the @ alias before adding components: https://ui.shadcn.com/docs/installation/vite .

For the dev proxy, add `server: { proxy: { '/api': 'http://localhost:3000' } }` to the existing `defineConfig` object in apps/web/vite.config.ts, preserving the existing plugins. Add `app.get('/api/v1/health', (c) => c.json({ status: 'ok' }))` to the Hono starter before starting its server. Use the default port 3000 or adjust both configs together.

Open two terminals at the repository root:

```powershell
pnpm --dir apps/web dev
```

```powershell
pnpm --dir apps/api dev
```

In another terminal check `Invoke-RestMethod http://localhost:5173/api/v1/health` (adjust frontend port if Vite reports a different one). Expected status: ok. This is a smoke check, not an authorization or production test.

Install Spec Kit if needed with `uv tool install specify-cli`, commit a reviewed baseline, then run `specify init --here --integration codex --script ps` at the root. Review the merge prompt and preserve existing AGENTS.md instructions. Copy the foundation pack to the repository root and merge rather than overwrite any existing documents. Invoke `$speckit-constitution` in Codex after reviewing the new architecture; no product code until the first feature specification and plan are approved.

This is a setup guide, not installed software. Package scaffolding, smoke check and Codex integration have not been executed in the user's environment.
