<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Owls Nest architecture

- Keep build-stage metadata in `src/lib/stages.ts` so future stage navigation and roadmap content share one source of truth.
- Keep unbuilt stages informational and non-interactive until their real workflows exist; the UI must not imply live data or integrations.
- Keep the owl geometry aligned between `src/components/owl-mark.tsx` and `public/favicon.svg` so browser and in-app branding stay consistent.
- Store global privileges only in protected `public.user_roles`, never in editable profiles or signup metadata, to prevent self-promotion.
- Keep event directories shared in `event_teams` and link divisions through `event_team_divisions` with event-scoped foreign keys, to avoid duplicate records and cross-event links.
- Keep Stage 01 database-only; do not wire tournament screens or imply a VEX connection before those workflows are requested.
- Put every signed-in application route under `src/routes/_authenticated/`; keep sign-in and password recovery public so the client-side Supabase session guard cannot flash protected content.
- Registration must call Supabase Auth with `display_name` metadata only: the existing `create_scout_profile` trigger owns profile and role insertion, and clients must never insert roles or send role metadata.
- Password recovery uses the public `/forgot-password` and `/reset-password` routes; the recovery form updates only the new password, never a signed-in `current_password` change.
