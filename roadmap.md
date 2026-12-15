# Current work

- [x] Inspect existing app architecture and connected database.
- [x] Confirm scout access: active scouts can read all shared events.
- [x] Apply tournament foundation migration with protected roles and shared directories.
- [ ] Address three SECURITY DEFINER exposure warnings and query-performance warnings; paused per owner's stop-on-issue instruction, awaiting permission to continue.
- [ ] Verify schema, access rules, signup trigger, and constraints with retained database tests after warnings are resolved.
- [x] Report successful migration and remaining security/setup work.
- [x] Inspect the existing signup trigger, profile policies, and role policies; no authentication migration is needed.
- [x] Add email/password sign-in, registration, and password recovery without self-selected roles.
- [x] Add a protected account workspace using the existing profiles and user_roles records.
- [x] Add authentication tests and verify loading, errors, guards, and mobile layouts.
- [ ] Exercise live registration and recovery with a real email address; no test users will be created automatically.

## Stage 01 — Tournament management

- [x] Database: add season/archive/sync fields, qualification matches and alliance line-ups.
- [x] VEX Events: targets only https://events.vex.com/api/v2/; real events, teams, divisions and matches verified with the owner's token.
- [x] Import and manual sync through coach-only server functions (new Supabase Edge Functions are refused in this project; owner informed); token is the server-only secret VEX_EVENTS_API_TOKEN. Verified by a dry run on real data; not yet run end to end by a signed-in coach.
- [x] Event dashboard, event create/edit/archive, divisions, teams, qualification matches (manual entry always available).
- [x] Test coach and scout permissions and database rules in the real database (rolled back), and layouts/error handling with a stand-in backend; signed-in checks against the live backend are not possible from here.
- [x] Screen for coaches to assign scouts to Silver Owl teams (Stage 01.5).
- [x] Final report: what was built, database changes, configuration needed, anything unfinished.
- [ ] Owner: publish, then import one real event as a coach to confirm the live import end to end.

## Stage 01.5 — Scout management and team workspaces

- [x] Database: coach-only scout account list with emails; `scouting_notes` table with team-scoped access rules (27 rolled-back checks passed).
- [x] Coach screen at /scouts: Silver Owl teams, assign / deactivate / reactivate / remove scouts, unassigned filter; walkthrough passed against a stand-in backend.
- [ ] Owner: add the real Silver Owl teams and assign scouts after publishing (signed-in checks against the live backend are not possible from here).
- [x] Screen for scouts to write team notes (built in Stage 02 on team profiles).

## Student account onboarding

- [x] Database: `scout_invitations` and `scout_invitation_teams` (coach-only), verified-email claiming, coach onboarding and edit actions; 14-day expiry (owner's answer).
- [x] Access rules, duplicate rule and claiming tested in the real database: 37 rolled-back checks passed.
- [x] Scouts page: Add students (single + CSV with several teams), roster review, results, invitations with edit / cancel / reopen; walkthrough passed on mobile and desktop against a stand-in backend.
- [x] Coach-issued activation codes: database (hashed, single-use, 14 days, 10-attempt lock), coach code controls, student activation on the sign-in page; 30 rolled-back database checks passed.
- [ ] Owner: after publishing, onboard one real student, hand over the code and have them activate, to confirm account creation and sign-in end to end (no account is created or altered for checks).
- [ ] Future: send and resend invitation emails once an email provider is chosen (database is ready; nothing is sent today).

## Stage 02 — Match scouting and team intelligence

- [x] Database: `scouting_reports`, note categories and author names on `scouting_notes`, `team_scouting_status` (flag / DNP per workspace); 43 rolled-back permission checks passed.
- [x] Scouting page: workspace, event and division pickers, real match list with tap-to-scout report form, report review and editing.
- [x] Team directory (search, division, Play with / against from the schedule, flagged, DNP at the bottom) and team profiles with schedule, reports, categorised notes and earlier-event history.
- [x] Walkthrough on phone, tablet (portrait and landscape) and desktop against a stand-in backend: 9 checks passed.
- [ ] Owner: publish, sync a real match schedule, then have a signed-in scout submit one report (signed-in checks against the live backend are not possible from here).
