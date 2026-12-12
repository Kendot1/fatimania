---
name: fatimania-db-security
description: Plan or audit Supabase PostgreSQL schema, migrations, RLS, Storage permissions and student privacy.
---

# Workflow

1. Inspect schema/migrations and the active feature spec.
2. Identify data ownership, foreign keys, constraints, indexes and retention needs.
3. Design default-deny policies for exposed tables, explicit Storage rules and tests for anonymous, unverified, verified, suspended, other-user and admin access as applicable.
4. Flag privileged client use, sensitive fields, and untrusted role changes. Never run remote resets or use production data. Return evidence and suggested fixes.
