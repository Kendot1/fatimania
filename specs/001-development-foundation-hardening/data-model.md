# Conceptual Data Model: Foundation Hardening

No application database schema or migration is introduced.

- **Workspace configuration**: root private package, package membership, root lockfile and commands; each application retains its manifest. Exactly one authoritative workspace and root lockfile.
- **Environment template**: name, visibility (frontend public or backend private), non-secret example and required/optional status. A backend-private value must never be exposed through frontend configuration.
- **Verification result**: scenario, command or procedure, outcome (pass/fail/blocked/skipped/unverified), evidence and blocker if any. Only a verified pass satisfies a mandatory acceptance criterion; record no secret values.
- **Project skill**: name, version-controlled guidance path, discovery and loading outcome. Skills remain reusable in the project; Codex-specific files are not presumed executable by Hermes.

Relationships: workspace commands produce verification results; configuration templates support startup checks; a skill discovery check produces a verification result. These are conceptual records, not new persistent tables. Verification may move from blocked to pass only after the actual check succeeds.
