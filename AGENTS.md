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
- Tournament reads and writes live in `src/lib/tournaments.ts` and use the browser Supabase client, so RLS (coach manages, active scout reads) is the only gate; pure rules and error wording live in `src/lib/tournament-rules.ts` and are covered by `src/test/tournament-rules.test.ts`.
- Save a qualification match only through the `save_qualification_match` RPC so the match and both alliances are written atomically.
- Archive events with `events.archived_at`; the UI never hard-deletes an event, so tournament history cannot be lost by a tap.
- Official data comes only from `https://events.vex.com/api/v2` (never robotevents.com), called from `src/lib/vex-events.server.ts` behind coach-checked server functions in `src/lib/vex-events.functions.ts`; this stack refuses new Supabase Edge Functions, so server functions hold the server-only secret `VEX_EVENTS_API_TOKEN` instead.
- VEX server functions write with the caller's own Supabase client from `requireSupabaseAuth`, never the service role, so RLS still decides what a sync may change; `src/lib/supabase-auth-attacher.ts` in `src/start.ts` supplies the bearer token.
- Wrap every signed-in page in `AppShell` and read the role with `useAccount()`; hide coach controls for scouts but never rely on that for security.
- Put every signed-in application route under `src/routes/_authenticated/`; keep sign-in and password recovery public so the client-side Supabase session guard cannot flash protected content.
- Registration must call Supabase Auth with `display_name` metadata only: the existing `create_scout_profile` trigger owns profile and role insertion, and clients must never insert roles or send role metadata.
- Password recovery uses the public `/forgot-password` and `/reset-password` routes; the recovery form updates only the new password, never a signed-in `current_password` change.
- Scout management reads and writes live in `src/lib/scout-management.ts` (browser client, RLS is the gate) with pure rules in `src/lib/scout-rules.ts`; coaches get scout emails only through the `list_scout_accounts` RPC, a SECURITY INVOKER wrapper over a coach-checked `private` definer function, so `auth.users` is never exposed.
- Gate every team-private table (starting with `scouting_notes`) on `private.can_access_silver_owl_team(silver_owl_team_id)`, so one function decides workspace access for coaches, active assignments and inactive ones.
- Silver Owl teams are switched inactive, never deleted from the UI, because deleting a team cascades to its scouting records.
- Student onboarding goes only through the coach-checked `onboard_scout` RPC (invoker wrapper over a `private` definer), which looks emails up server-side, so the browser never decides whether an account exists and no duplicate account or invitation is created.
- An invitation is accepted only inside `private.claim_scout_invitations`, which requires a confirmed email and a scout role; `scout_invitations_guard` refuses any other write of `accepted`, so team access can never come from an unverified account or a client-supplied team list.
- Claiming is triggered by `auth.users` triggers that swallow their own errors (sign-up must never be blocked) plus the `claim_my_scout_invitations` RPC called from `scoutAccessQueryOptions` as the retry path.
- Invitation reads and writes live in `src/lib/scout-invitations.ts` under the `["scout-roster", …]` query key so every roster write refreshes them; pure roster/CSV rules live in `src/lib/invitation-rules.ts`, covered by `src/test/invitation-rules.test.ts`.
- Invitations are cancelled or reopened, never deleted, and their email is immutable; the validity period lives only in `scout_invitations_guard`, and `last_sent_at`/`send_count`/`last_send_error` plus the `failed` state are reserved for a future server-side email sender.
- Student activation is the public server functions in `src/lib/student-activation.functions.ts`; they are the only code that uses the service-role client for auth (via `student-activation.server.ts`) and must stay answer-only ("matched" or not) so they never reveal whether an email or invitation exists.
- An activation is valid only if `verify_scout_activation` (executable by `service_role` alone) returns a row; the server never accepts a role or team as input, because the existing `auth.users` triggers assign the scout role and claim the invitation's own teams.
- Activation codes are written only by `generate_scout_activation_code` and `verify_scout_activation` (flag `owls_nest.setting_activation_code`); `scout_invitations_guard` ignores any other write and wipes the bcrypt hash on every status change, so codes are single-use and die with a cancel, reopen, expiry or regenerate.
