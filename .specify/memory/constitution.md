<!--
Sync Impact Report (remove before committing)
Version change: unversioned scaffold → 1.0.0 (initial constitution, owner-ratified)
Modified principles: five scaffold placeholders replaced by project principles
Added sections: Technical and Safety Constraints; Development Workflow
Removed sections: none
Follow-up: none.
-->
# Fatimania Constitution

## Core Principles

### I. Student-Led, Evidence-Based Scope

Fatimania MUST remain independent and student-led. It MUST NOT claim university endorsement or
institutional system access without evidence. Feature requirements MUST distinguish validated findings
from hypotheses. The initial focus is finding collaborators; additional features MUST have a reviewed
specification and an explained need.

### II. Privacy, Consent, and Safety by Default

The system MUST collect only data needed for an approved purpose. Discoverability MUST default to off
until the user explicitly opts in. Email verification MUST NOT be treated as student eligibility.
Verification evidence, private profile data, and messages MUST remain private. Development MUST use
synthetic data. Reporting, blocking, and moderation MUST be addressed before a real-user pilot.

### III. Server-Enforced Authorization

Protected domain APIs MUST validate access tokens server-side. Business operations MUST use a
user-scoped client and enforce authorization in the server and PostgreSQL row-level security (RLS).
Exposed tables MUST have default-deny RLS and explicit policies. Client route guards MUST NOT be
considered a security boundary. Privileged keys MUST NOT be exposed to the browser.

### IV. Accessible and Resilient Experiences

Interfaces MUST be responsive and keyboard-operable, with accessible controls and explicit loading,
empty, and error states. Expected failures MUST be handled without exposing sensitive information.

### V. Verified, Maintainable Changes

Changes MUST use TypeScript strictness, Zod at untrusted boundaries, and automated tests for relevant
authorization and failure cases. Contributors MUST run relevant available lint, typecheck, test, and
build checks and report failures and skipped checks. New dependencies, services, and abstractions MUST
have an explained need, keeping the system auditable and proportionate to the pilot scope.

## Technical and Safety Constraints

- Use one pnpm workspace: React, Vite, and TypeScript client-side SPA in apps/web; modular Hono and
  Node.js backend in apps/api. Use React Router; do not introduce server-rendering conventions.
- Use Supabase for PostgreSQL, Auth, and Storage; introduce Realtime later when needed and authorized.
- Route handlers authenticate and validate; services own business rules; repositories handle
  persistence with a user-scoped client. Use version-controlled database migrations.
- Do not assume institutional email access or official OLFU integration. Keep verification evidence
  separate and private; restrict privileged operations to explicitly authorized purposes.
- Do not reset a remote database or deploy without explicit owner approval.

## Development Workflow

- Follow Spec Kit: constitution, specify, clarify, plan, tasks, analyze, implement, and validate.
- Do not implement product features until the owner reviews the specification, plan, and acceptance
  criteria. Do not silently rewrite requirements.
- Review changes against acceptance criteria and this constitution. Include denied-access and
  cross-user or cross-role cases where applicable, including RLS integration tests when configured.
- Record check results and outstanding risks accurately; do not claim a check passed without evidence.
- Explain important decisions to the owner in beginner-friendly language; keep secrets out of logs,
  commits, and prompts.

## Governance

This constitution governs project practices once ratified by the owner. Until then it is a proposal;
existing repository guidance remains in force. Amendments require documentation, owner review and
approval, and a migration plan when existing work must change. Reviews MUST check compliance and
record unresolved exceptions for owner approval before implementation or release.

Constitution versions use MAJOR.MINOR.PATCH: MAJOR for incompatible principle removals or
redefinitions, MINOR for added or materially expanded principles or sections, and PATCH for
clarifications and non-semantic corrections. The ratification date records original owner adoption;
the last amended date records the latest document change. AGENTS.md provides working guidance but
MUST NOT override a ratified constitution.

**Version**: 1.0.0 | **Ratified**: 2026-12-13 | **Last Amended**: 2026-12-13
