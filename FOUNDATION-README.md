# Fatimania foundation pack

Hermes is the primary engineering assistant for this project. From the project session, discover `.agents/skills` through `skills_list` and load a named skill with `skill_view`, such as `fatimania-spec-review`. Follow the Spec Kit workflow and the owner-reviewed feature specification and plan. The `.codex/agents` definitions below are Codex-specific and are not assumed executable by Hermes. See `docs/react-setup.md` for current local commands and safe configuration.

This repository contains React/Vite and Hono applications, project guidance, five reusable project skills and four Codex-specific agent definitions. No remote deployment is configured.

The Codex-specific agent definitions are optional guidance for Codex; use Hermes delegation separately when an independent review is useful. Product features require an owner-reviewed specification, plan and acceptance criteria.

The revised architecture uses a pnpm workspace with apps/web and apps/api. See `docs/react-setup.md` for setup instructions. Existing installations should merge the revised AGENTS.md and architecture guidance, not overwrite approved local changes.
