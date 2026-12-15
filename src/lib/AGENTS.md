# src/lib — match scouting

- Match scouting reads and writes live in `src/lib/scouting.ts` under the `["scouting", …]` query key (browser client, RLS is the gate); pure rules live in `src/lib/scouting-rules.ts`, covered by `src/test/scouting-rules.test.ts`.
- `scouting_reports`, `scouting_notes` and `team_scouting_status` are filtered to one workspace in the UI with `inWorkspace`, but access is decided only by `private.can_access_silver_owl_team`; their stamp triggers set the author and refuse moving a row to another workspace, event, match or team.
- A report references its match through `(event_id, division_id, match_id)` with no cascade and checks the line-up by trigger, not a foreign key, because VEX sync deletes and re-inserts `match_alliance_teams`; never add a cascade that could delete reports.
- Author names are copied into `author_name` on insert so teammates can see who wrote a record without widening `profiles` access.
- A VEX team's profile is one `event_teams` row; history is every row with the same `vex_team_number`, so nothing is copied between events.
