import { CalendarClock, Check } from "lucide-react";
import { useMemo, useState } from "react";

import { ReportDialog, type ReportTarget } from "@/components/scouting/reports";
import { controlClass, EmptyState, Field } from "@/components/tournaments/ui";
import type { Report, Workspace } from "@/lib/scouting";
import { formatMatchTime } from "@/lib/tournament-rules";
import type { EventDetail } from "@/lib/tournaments";
import { cn } from "@/lib/utils";

/** The real schedule for the chosen event and division. Tap a team to scout it in that match. */
export function MatchList({
  detail,
  divisionId,
  workspace,
  reports,
  userId,
}: {
  detail: EventDetail;
  divisionId: string | null;
  /** The single workspace reports are written to; null while a coach looks across all teams. */
  workspace: Workspace | null;
  reports: Report[];
  userId: string;
}) {
  const [jump, setJump] = useState("");
  const [target, setTarget] = useState<ReportTarget | null>(null);
  const teams = useMemo(() => new Map(detail.teams.map((team) => [team.id, team])), [detail.teams]);
  const divisionNames = useMemo(
    () => new Map(detail.divisions.map((division) => [division.id, division.division_name])),
    [detail.divisions],
  );

  const inDivision = detail.matches.filter(
    (match) => !divisionId || match.division_id === divisionId,
  );
  const visible = inDivision.filter(
    (match) => !jump || String(match.match_number).startsWith(jump),
  );

  if (inDivision.length === 0) {
    return (
      <EmptyState icon={CalendarClock} title="No matches scheduled yet">
        {divisionId
          ? "This division has no qualification matches yet. "
          : "This event has no qualification matches yet. "}
        They appear here as soon as a coach syncs or adds the schedule; nothing is made up in the
        meantime. Team notes can still be written from the Teams tab.
      </EmptyState>
    );
  }

  return (
    <section aria-label="Matches">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:items-end">
        <Field label="Jump to match" htmlFor="jump-match">
          <input
            id="jump-match"
            inputMode="numeric"
            placeholder="Match number"
            value={jump}
            onChange={(e) => setJump(e.target.value.replace(/\D/g, ""))}
            className={controlClass}
          />
        </Field>
        <p className="text-sm leading-6 text-muted-foreground">
          {workspace
            ? `Tap a team to scout it for ${workspace.team_number}.`
            : "Choose one Silver Owl team above to write reports."}
        </p>
      </div>

      {visible.length === 0 ? (
        <p className="mt-5 text-sm text-muted-foreground">No match starts with {jump}.</p>
      ) : null}
      <ul className="mt-4 grid gap-3 lg:grid-cols-2">
        {visible.map((match) => {
          const label = `Q${match.match_number}`;
          const lineup = match.red.length + match.blue.length > 0;
          return (
            <li key={match.id} className="rounded-2xl border border-border bg-card p-4 shadow-card">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-3">
                <h3 className="font-display text-xl font-bold tracking-[-0.02em]">{label}</h3>
                <p className="text-right text-xs leading-5 break-words text-muted-foreground">
                  {formatMatchTime(match.scheduled_at)}
                  {match.field_name ? ` · ${match.field_name}` : ""}
                  {!divisionId && detail.divisions.length > 1
                    ? ` · ${divisionNames.get(match.division_id) ?? ""}`
                    : ""}
                </p>
              </div>
              {lineup ? (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {(["red", "blue"] as const).map((alliance) => (
                    <div
                      key={alliance}
                      className={cn(
                        "min-w-0 rounded-xl border p-2",
                        alliance === "red"
                          ? "border-alliance-red/35 bg-alliance-red-soft"
                          : "border-alliance-blue/35 bg-alliance-blue-soft",
                      )}
                    >
                      <p
                        className={cn(
                          "px-1 font-mono text-[10px] font-semibold tracking-[0.12em] uppercase",
                          alliance === "red" ? "text-alliance-red" : "text-alliance-blue",
                        )}
                      >
                        {alliance}
                      </p>
                      <div className="mt-1.5 grid gap-2">
                        {match[alliance].map((teamId) => {
                          const team = teams.get(teamId);
                          if (!team) return null;
                          const here = reports.filter(
                            (report) =>
                              report.match_id === match.id && report.event_team_id === teamId,
                          );
                          const mine = workspace
                            ? here.find(
                                (report) =>
                                  report.created_by === userId &&
                                  report.silver_owl_team_id === workspace.id,
                              )
                            : undefined;
                          return (
                            <button
                              key={teamId}
                              type="button"
                              disabled={!workspace}
                              aria-label={`${mine ? "Edit your report on" : "Scout"} ${team.vex_team_number} in ${label}`}
                              onClick={() =>
                                workspace &&
                                setTarget({
                                  workspaceId: workspace.id,
                                  workspaceNumber: workspace.team_number,
                                  eventId: detail.event.id,
                                  divisionId: match.division_id,
                                  matchId: match.id,
                                  eventTeamId: teamId,
                                  title: `${label} · ${team.vex_team_number}`,
                                  existing: mine ?? null,
                                })
                              }
                              className="grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-border bg-card px-3 py-1.5 text-left transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:opacity-70"
                            >
                              <span className="min-w-0">
                                <span className="block font-mono text-base font-bold">
                                  {team.vex_team_number}
                                </span>
                                <span className="block truncate text-xs text-muted-foreground">
                                  {here.length > 0
                                    ? `${here.length} report${here.length === 1 ? "" : "s"}`
                                    : team.team_name}
                                </span>
                              </span>
                              {mine ? (
                                <Check
                                  className="size-5 shrink-0 text-primary"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 rounded-xl border border-dashed border-border p-3 text-sm leading-6 text-muted-foreground">
                  The teams for this match haven't been published yet, so it can't be scouted.
                </p>
              )}
            </li>
          );
        })}
      </ul>

      {target ? (
        <ReportDialog
          key={`${target.matchId}-${target.eventTeamId}`}
          target={target}
          onClose={() => setTarget(null)}
        />
      ) : null}
    </section>
  );
}
