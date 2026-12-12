# Fatimania foundation pack

This pack contains project guidance, draft product/architecture decisions, five reusable Codex skills and four custom Codex subagents. It is not a runnable React application, and does not contain installed packages, credentials, or generated Spec Kit files. Extract at the application repository root after creating the React/Vite and Hono scaffolds and initializing Spec Kit. If AGENTS.md already exists, merge the supplied `AGENTS.md` with it instead of replacing framework or Spec Kit guidance. Review all files before committing. No remote deployment is configured.

Use `docs/constitution-draft.md` as input to `$speckit-constitution`. Start feature F-001 after the constitution is reviewed. Custom skills can be invoked with `$fatimania-spec-review`, `$fatimania-api-design`, `$fatimania-db-security`, `$fatimania-ui-review` and `$fatimania-test-plan`. The four subagents are optional reviewers, not autonomous background workers. Restart Codex if new definitions are not discovered. The pack was checked for TOML syntax and expected paths only; it has not been executed in Codex or on your computer.

The revised architecture uses a pnpm workspace with apps/web and apps/api. See `docs/react-setup.md` for setup instructions. Existing installations should merge the revised AGENTS.md and architecture guidance, not overwrite approved local changes.
