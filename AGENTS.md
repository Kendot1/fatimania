# Fatimania repository guidance

Fatimania is a proposed independent student-led OLFU community platform. Its initial differentiator is finding collaborators, not recreating Facebook. Read `docs/product-scope.md`, `docs/architecture.md`, the current feature specification and `.specify/memory/constitution.md` (once ratified).

## Working rules

- Follow Spec Kit: constitution, specify, clarify, plan, tasks, analyze, implement, validate. Do not implement product features before their specification, plan and acceptance criteria have been reviewed by the owner. Do not rewrite requirements silently.
- Use React + Vite + TypeScript in apps/web (client-side SPA), one Hono/Node.js modular backend in apps/api, and Supabase for PostgreSQL, Auth, Storage and (later) Realtime. Keep both apps in one pnpm workspace. Use React Router for client routing and do not introduce server-rendering framework conventions. Do not introduce dependencies or services without an explained need.
- Hono route handlers authenticate and validate; the browser sends a Supabase access token to protected domain APIs; validate it server-side, use the user-scoped client and enforce RLS. Services own business rules; repositories handle persistence with a user-scoped client. Enforce authorization on the server and with RLS. Never expose privileged keys, verification evidence, private profile data or messages. Use synthetic data in development.
- Do not assume institutional email access or official OLFU integration. Email verification and student eligibility are distinct. Default matchmaking discoverability to off until explicit consent.
- Use migrations, TypeScript strictness, Zod at untrusted boundaries, and automated tests for authorization and failure cases. Never reset a remote database or deploy without explicit approval.
- Keep UI accessible, responsive, keyboard-operable and explicit about loading, empty and error states.
- Run the available checks (lint, typecheck, tests, build) relevant to each change; report exactly what ran and what failed or was skipped. Do not claim tests pass without evidence.
- Use project subagents for independent review when useful; the main agent owns integration and resolves conflicts. Do not parallelize changes to the same files.
- Explain important decisions to the owner in beginner-friendly language. Keep secrets out of logs, commits and prompts.

## Scope Control and Completion

- Keep implementation proportional to feature complexity.
- Prefer the simplest solution satisfying approved requirements.
- Do not introduce requirements during convergence.
- Generate corrective tasks only for genuine violations
  of approved requirements.
- Reuse valid verification evidence.
- Distinguish mandatory defects from optional improvements.
- Record non-blocking technical debt for future consideration.
- Accept working software when mandatory acceptance
  criteria are satisfied.
- Do not pursue architectural perfection at the expense
  of product delivery.
