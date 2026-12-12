# Proposed architecture (ADR-001, React revision)

Status: proposed. React + Vite replaces the prior framework selection. Review against the first feature plan before adopting implementation details.

## Shape
One pnpm workspace repository with a client-side React/TypeScript/Vite SPA (apps/web) and one modular Hono REST API on Node.js (apps/api). Use React Router, Tailwind CSS and shadcn/ui for the UI. Supabase manages PostgreSQL, Auth and Storage, with Realtime and pgvector introduced later. The backend remains a modular monolith; do not split domain modules into microservices. The two apps may be deployed separately or behind one origin; deployment is not configured yet.

```text
React SPA --> /api/v1 --> Hono routes / auth / validation
                              |
                         feature services
                              |
                       repositories (user-scoped)
                              |
                      Supabase PostgreSQL + RLS

React SPA --> Supabase Auth (and later authorized Realtime/Storage)
```

Use a Vite development proxy for /api, with the backend on localhost:3000 and the frontend on localhost:5173 by default. In production configure a same-origin reverse proxy or explicit allowed origins and an API base URL. Configure an SPA fallback for client-side routes, without intercepting API requests. Supabase Auth owns credentials and sessions; domain APIs own business operations. The browser sends a bearer access token to protected APIs. Validate the token server-side (e.g. Supabase Auth getUser(token)) and use a user-scoped Supabase client so RLS applies; don't trust client-provided roles or eligibility. Browser route guards are only UX, never a security boundary.

## Proposed code boundaries
```
apps/web/src/app/                 # React Router and providers
apps/web/src/components/ui/       # shadcn primitives
apps/web/src/features/<feature>/  # feature UI, hooks, client API calls
apps/web/src/lib/                # browser client and shared UI helpers
apps/api/src/index.ts            # Hono Node entry point
apps/api/src/middleware/         # auth, validation, errors
apps/api/src/modules/<feature>/  # routes, services, repositories, tests
packages/contracts/              # optional shared Zod contracts/types when useful
supabase/migrations/             # version-controlled schema and policy changes
specs/                           # feature specs, plans and tasks
```
Create directories only when needed. Shared contracts must not import server-only code. Do not install every planned dependency before use. Avoid duplicate layers or abstractions without a reason.

## Security decisions
Default-deny RLS on exposed tables, explicit policies and storage permissions. Validate sessions server-side; do not trust client-supplied roles or student status. A privileged service client is restricted to specific authorized administrative operations and never exposed to the browser. VITE_ variables are public; only Supabase URL, publishable key and nonsecret client configuration belong there. Keep API/model keys server-side. Keep verification evidence separate and private; minimize its collection. Test cross-user and cross-role access. Never use production student data in development.

## Proposed checks
Run frontend lint and build, backend typecheck and build when configured, feature tests with Vitest and browser flows with Playwright when configured. RLS integration tests with local Supabase; test denied cases as well as successful ones. Performance targets and test workloads must be agreed before claiming compliance. Verify the frontend can reach the backend health endpoint before beginning product features.

## Later decisions
AI SDK with provider selected by cost, quality and data handling; pgvector only after useful searchable data exists. Realtime authorization, background jobs, caching, monitoring, email delivery and hosting plans to be evaluated at the relevant release. A static frontend host and a Node-capable API host or single-origin deployment are possible. No production deployment or remote database changes without owner approval.
