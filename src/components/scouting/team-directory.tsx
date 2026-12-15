import { Link } from "@tanstack/react-router";
import { Ban, ChevronRight, Flag, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";

import { Pill, ToggleButton } from "@/components/scouting/ui";
import { controlClass, EmptyState, ErrorNote } from "@/components/tournaments/ui";
import { useScoutingMutation } from "@/hooks/use-scouting-mutation";
import {
  setTeamStatus,
  type Note,
  type Report,
  type TeamStatus,
  type Workspace,
} from "@/lib/scouting";
import {
  ALL_WORKSPACES,
  buildDirectory,
  filterDirectory,
  formatWhen,
  getScoutingErrorMessage,
  teamRelations,
  type Relation,
} from "@/lib/scouting-rules";
import type { EventDetail } from "@/lib/tournaments";
import { cn } from "@/lib/utils";

/** Flag and DNP for one team in one workspace. Coaches looking across all teams only read them. */
export function StatusToggles({
  workspace,
  eventId,
  eventTeamId,
  teamNumber,
  flagged,
  dnp,
}: {
  workspace: string | null;
  eventId: string;
  eventTeamId: string;
  teamNumber: string;
  flagged: boolean;
  dnp: boolean;
}) {
  const [error, setError] = useState("");
  const writable = workspace !== null && workspace !== ALL_WORKSPACES;
  const save = useScoutingMutation((next: { flagged: boolean; dnp: boolean }) =>
    setTeamStatus({ workspaceId: workspace ?? "", eventId, eventTeamId, ...next }),
  );
  const change = (next: { flagged: boolean; dnp: boolean }) => {
    setError("");
    save.mutate(next, { onError: (e) => setError(getScoutingErrorMessage(e)) });
  };

  return (
    <div className="min-w-0">
      <div className="flex gap-2">
        <ToggleButton
          on={flagged}
          disabled={!writable || save.isPending}
          label={`${flagged ? "Remove flag from" : "Flag"} ${teamNumber}`}
          onClick={() => change({ flagged: !flagged, dnp })}
        >
          <Flag className="size-4" aria-hidden="true" /> Flag
        </ToggleButton>
        <ToggleButton
          on={dnp}
          disabled={!writable || save.isPending}
          label={`${dnp ? "Restore" : "Mark DNP"} ${teamNumber}`}
          onClick={() => change({ flagged, dnp: !dnp })}
        >
          <Ban className="size-4" aria-hidden="true" /> {dnp ? "Restore" : "DNP"}
        </ToggleButton>
      </div>
      {error ? (
        <div className="mt-2">
          <ErrorNote message={error} />
        </div>
      ) : null}
    </div>
  );
}

const RELATION_LABELS: Record<Relation, string> = { with: "Play with", against: "Play against" };

export function TeamDirectory({
  detail,
  divisionId,
  workspace,
  workspaces,
  reports,
  notes,
  statuses,
}: {
  detail: EventDetail;
  divisionId: string | null;
  workspace: string | null;
  workspaces: Workspace[];
  reports: Report[];
  notes: Note[];
  statuses: TeamStatus[];
}) {
  const [search, setSearch] = useState("");
  const [relation, setRelation] = useState<Relation | null>(null);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const all = workspace === ALL_WORKSPACES;

  const directory = useMemo(() => {
    const ownNumbers = workspaces
      .filter((candidate) => all || candidate.id === workspace)
      .map((candidate) => candidate.team_number);
    const ownTeamIds = detail.teams
      .filter((team) => ownNumbers.includes(team.vex_team_number))
      .map((team) => team.id);
    return buildDirectory(
      detail.teams,
      reports,
      notes,
      statuses,
      teamRelations(detail.matches, ownTeamIds),
    );
  }, [all, detail.matches, detail.teams, notes, reports, statuses, workspace, workspaces]);

  const visible = filterDirectory(directory, { search, divisionId, relation, flaggedOnly });
  const workspaceNumbers = new Map(workspaces.map((item) => [item.id, item.team_number]));
  const markedBy = (teamId: string, mark: "flagged" | "dnp") =>
    statuses
      .filter((status) => status.event_team_id === teamId && status[mark])
      .map((status) => workspaceNumbers.get(status.silver_owl_team_id) ?? "")
      .join(", ");

  if (detail.teams.length === 0) {
    return (
      <EmptyState icon={Users} title="No teams in this event yet">
        Teams appear here once a coach imports the event from VEX Events or adds them by hand.
      </EmptyState>
    );
  }

  return (
    <section aria-label="Team directory">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search teams by number or name"
          placeholder="Search by team number or name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={cn(controlClass, "pl-10")}
        />
      </div>
      <div role="group" aria-label="Filter teams" className="mt-3 flex flex-wrap gap-2">
        {(["with", "against"] as const).map((item) => (
          <ToggleButton
            key={item}
            on={relation === item}
            onClick={() => setRelation(relation === item ? null : item)}
          >
            {RELATION_LABELS[item]}
          </ToggleButton>
        ))}
        <ToggleButton on={flaggedOnly} onClick={() => setFlaggedOnly(!flaggedOnly)}>
          <Flag className="size-4" aria-hidden="true" /> Flagged
        </ToggleButton>
      </div>
      <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">
        {visible.length} of {directory.length} teams
        {relation ? " · from the match schedule" : ""}
      </p>

      <ul className="mt-3 grid gap-3 lg:grid-cols-2">
        {visible.map((team) => (
          <li
            key={team.id}
            className={cn(
              "rounded-2xl border border-border bg-card p-4 shadow-card",
              team.dnp && "bg-muted/60",
            )}
          >
            <Link
              to="/teams/$eventTeamId"
              params={{ eventTeamId: team.id }}
              search={workspace ? { ws: workspace } : {}}
              aria-label={`Open ${team.number} ${team.name}`}
              className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="min-w-0">
                <span
                  className={cn(
                    "block font-mono text-lg font-bold",
                    team.dnp && "text-muted-foreground line-through",
                  )}
                >
                  {team.number}
                </span>
                <span className="block truncate text-sm text-muted-foreground">{team.name}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Pill>
                {team.reportCount} report{team.reportCount === 1 ? "" : "s"}
              </Pill>
              {team.noteCount > 0 ? (
                <Pill>
                  {team.noteCount} note{team.noteCount === 1 ? "" : "s"}
                </Pill>
              ) : null}
              {team.dnp ? (
                <Pill tone="warn">DNP{all ? ` · ${markedBy(team.id, "dnp")}` : ""}</Pill>
              ) : null}
              {team.flagged ? (
                <Pill tone="mark">Flagged{all ? ` · ${markedBy(team.id, "flagged")}` : ""}</Pill>
              ) : null}
              {team.relations.map((item) => (
                <Pill key={item}>{RELATION_LABELS[item]}</Pill>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {team.lastObserved
                ? `Last observed ${formatWhen(team.lastObserved)}`
                : "Not observed yet"}
            </p>
            {all ? null : (
              <div className="mt-3">
                <StatusToggles
                  workspace={workspace}
                  eventId={detail.event.id}
                  eventTeamId={team.id}
                  teamNumber={team.number}
                  flagged={team.flagged}
                  dnp={team.dnp}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
      {visible.length === 0 ? (
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          No team matches these filters
          {relation ? "; Play with and Play against need a published match schedule" : ""}.
        </p>
      ) : null}
    </section>
  );
}
