# API

The Hono API is part of the root pnpm workspace. Follow [the setup guide](../../docs/react-setup.md) for installation, startup, quality checks, and the health endpoint. Do not install a separate nested workspace.

## Account operations

Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the API process environment for bearer-authenticated account reads. The email-change endpoint and interface are currently disabled: the native dual-confirmation callback integration is not yet verified. Settings password change is also disabled.

Set `SUPABASE_SERVICE_ROLE_KEY` in the API process environment only to enable hard deletion. Never expose it to the frontend. Deletion returns `204` only on provider acknowledgment. If the API reports `503 { "error": "Account outcome unknown" }`, do not report success or automatically resubmit either mutation. Settings password change is not exposed by this API.
