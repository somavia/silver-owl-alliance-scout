import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, ClipboardList, ShieldAlert } from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/app-shell";
import { MatchList } from "@/components/scouting/match-list";
import { ReportCard, ReportDialog, type ReportTarget } from "@/components/scouting/reports";
import { TeamDirectory } from "@/components/scouting/team-directory";
import { ToggleButton, WorkspacePicker } from "@/components/scouting/ui";
import { controlClass, EmptyState, Field } from "@/components/tournaments/ui";
import { WorkspaceError, WorkspaceNotFound, WorkspacePending } from "@/components/workspace-states";
import { useAccount } from "@/hooks/use-account";
import { accountQueryOptions } from "@/lib/auth";
import { eventScoutingQueryOptions, workspacesQueryOptions, type Workspace } from "@/lib/scouting";
import {
  ALL_WORKSPACES,
  canEditReport,
  inWorkspace,
  pickDefaultEvent,
  resolveWorkspace,
} from "@/lib/scouting-rules";
import { eventDetailQueryOptions, eventsQueryOptions } from "@/lib/tournaments";
import { cn } from "@/lib/utils";

const VIEWS = ["matches", "teams", "reports"] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABELS: Record<View, string> = {
  matches: "Matches",
  teams: "Teams",
  reports: "Reports",
};

type ScoutingSearch = { ws?: string; event?: string; division?: string; view?: View };

const TITLE = "Match scouting | Owls Nest";
const DESCRIPTION =
  "Scout scheduled matches and review every team at the event, kept separate for each Silver Owl team.";

export const Route = createFileRoute("/_authenticated/scouting")({
  validateSearch: (search: Record<string, unknown>): ScoutingSearch => {
    const text = (key: string) => {
      const value = search[key];
      return typeof value === "string" && value ? value : undefined;
    };
    const ws = text("ws");
    const event = text("event");
    const division = text("division");
    const view = VIEWS.find((candidate) => candidate === search["view"]);
    return {
      ...(ws ? { ws } : {}),
      ...(event ? { event } : {}),
      ...(division ? { division } : {}),
      ...(view && view !== "matches" ? { view } : {}),
    };
  },
  loaderDeps: ({ search }) => ({ event: search.event }),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context, deps }) => {
    const [, , events] = await Promise.all([
      context.queryClient.ensureQueryData(accountQueryOptions(context.authUser.id)),
      context.queryClient.ensureQueryData(workspacesQueryOptions),
      context.queryClient.ensureQueryData(eventsQueryOptions),
    ]);
    const eventId = deps.event ?? pickDefaultEvent(events)?.id;
    if (eventId) {
      await Promise.all([
        context.queryClient.ensureQueryData(eventDetailQueryOptions(eventId)),
        context.queryClient.ensureQueryData(eventScoutingQueryOptions(eventId)),
      ]);
    }
  },
  component: ScoutingPage,
  pendingComponent: WorkspacePending,
  errorComponent: WorkspaceError,
  notFoundComponent: WorkspaceNotFound,
});

function ScoutingPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { isCoach } = useAccount();
  const { data: workspaces } = useSuspenseQuery(workspacesQueryOptions);
  const { data: events } = useSuspenseQuery(eventsQueryOptions);

  const workspace = resolveWorkspace(workspaces, search.ws, isCoach);
  const eventId = search.event ?? pickDefaultEvent(events)?.id;
  const selectable = events.filter((event) => !event.archived_at || event.id === eventId);

  return (
    <AppShell>
      <p className="font-mono text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
        Match scouting
      </p>
      <h1 className="mt-2 font-display text-3xl leading-tight font-bold tracking-[-0.04em] sm:text-4xl">
        Scouting
      </h1>

      {workspace === null ? (
        <div className="mt-8">
          <EmptyState icon={ShieldAlert} title="You're not on a scouting team yet">
            Scouting is kept separate for each Silver Owl team. Ask a coach to assign you to your
            team, then come back here.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 rounded-3xl border border-border bg-card p-4 shadow-card sm:p-6 md:grid-cols-2">
            <WorkspacePicker
              workspaces={workspaces}
              value={workspace}
              allowAll={isCoach}
              onChange={(ws) =>
                void navigate({ to: ".", search: (prev) => ({ ...prev, ws }), replace: true })
              }
            />
            {selectable.length > 0 ? (
              <Field label="Event" htmlFor="scouting-event">
                <select
                  id="scouting-event"
                  className={controlClass}
                  value={eventId ?? ""}
                  onChange={(e) =>
                    void navigate({
                      to: ".",
                      search: ({ division: _division, ...prev }) => ({
                        ...prev,
                        event: e.target.value,
                      }),
                      replace: true,
                    })
                  }
                >
                  {selectable.map((event) => (
                    <option key={event.id} value={event.id}>
                      {event.event_name}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
          </div>

          {eventId ? (
            <EventScouting eventId={eventId} workspace={workspace} workspaces={workspaces} />
          ) : (
            <div className="mt-6">
              <EmptyState icon={CalendarDays} title="No events yet">
                Scouting starts from a real event. Once a coach imports or adds one, its matches and
                teams appear here.
              </EmptyState>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}

function EventScouting({
  eventId,
  workspace,
  workspaces,
}: {
  eventId: string;
  workspace: string;
  workspaces: Workspace[];
}) {
  const { view = "matches", division } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { isCoach, authUser } = useAccount();
  const { data: detail } = useSuspenseQuery(eventDetailQueryOptions(eventId));
  const { data: scouting } = useSuspenseQuery(eventScoutingQueryOptions(eventId));
  const [mineOnly, setMineOnly] = useState(!isCoach);
  const [target, setTarget] = useState<ReportTarget | null>(null);

  const divisionId = detail.divisions.some((item) => item.id === division)
    ? (division ?? null)
    : null;
  const current = workspaces.find((item) => item.id === workspace) ?? null;
  const reports = inWorkspace(scouting.reports, workspace);
  const notes = inWorkspace(scouting.notes, workspace);
  const statuses = inWorkspace(scouting.statuses, workspace);

  const teams = new Map(detail.teams.map((team) => [team.id, team.vex_team_number]));
  const matches = new Map(detail.matches.map((match) => [match.id, match]));
  const workspaceNumbers = new Map(workspaces.map((item) => [item.id, item.team_number]));
  const listed = reports.filter(
    (report) =>
      (!mineOnly || report.created_by === authUser.id) &&
      (!divisionId || report.division_id === divisionId),
  );

  return (
    <>
      {detail.divisions.length > 1 ? (
        <div role="group" aria-label="Division" className="mt-4 flex flex-wrap gap-2">
          <ToggleButton
            on={divisionId === null}
            onClick={() =>
              void navigate({
                to: ".",
                search: ({ division: _division, ...prev }) => prev,
                replace: true,
              })
            }
          >
            All divisions
          </ToggleButton>
          {detail.divisions.map((item) => (
            <ToggleButton
              key={item.id}
              on={divisionId === item.id}
              onClick={() =>
                void navigate({
                  to: ".",
                  search: (prev) => ({ ...prev, division: item.id }),
                  replace: true,
                })
              }
            >
              {item.division_name}
            </ToggleButton>
          ))}
        </div>
      ) : null}

      <nav aria-label="Scouting sections" className="mt-4 grid grid-cols-3 gap-2">
        {VIEWS.map((item) => (
          <button
            key={item}
            type="button"
            aria-current={view === item ? "page" : undefined}
            onClick={() =>
              void navigate({
                to: ".",
                search: ({ view: _view, ...prev }) =>
                  item === "matches" ? prev : { ...prev, view: item },
                replace: true,
              })
            }
            className={cn(
              "flex min-h-14 items-center justify-center gap-2 rounded-2xl border px-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              view === item
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:border-primary/40",
            )}
          >
            {VIEW_LABELS[item]}
            <span className="font-mono text-xs font-medium opacity-80">
              {item === "matches"
                ? detail.matches.length
                : item === "teams"
                  ? detail.teams.length
                  : reports.length}
            </span>
          </button>
        ))}
      </nav>

      <div className="mt-6">
        {view === "matches" ? (
          <MatchList
            detail={detail}
            divisionId={divisionId}
            workspace={current}
            reports={reports}
            userId={authUser.id}
          />
        ) : null}
        {view === "teams" ? (
          <TeamDirectory
            detail={detail}
            divisionId={divisionId}
            workspace={workspace}
            workspaces={workspaces}
            reports={reports}
            notes={notes}
            statuses={statuses}
          />
        ) : null}
        {view === "reports" ? (
          <section aria-label="Reports">
            <div role="group" aria-label="Whose reports" className="flex flex-wrap gap-2">
              <ToggleButton on={mineOnly} onClick={() => setMineOnly(true)}>
                My reports
              </ToggleButton>
              <ToggleButton on={!mineOnly} onClick={() => setMineOnly(false)}>
                {workspace === ALL_WORKSPACES
                  ? "All teams"
                  : `Whole ${current?.team_number ?? "team"}`}
              </ToggleButton>
            </div>
            {listed.length === 0 ? (
              <div className="mt-4">
                <EmptyState icon={ClipboardList} title="No reports here yet">
                  Open the Matches tab and tap a team to write the first one.
                </EmptyState>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 lg:grid-cols-2">
                {listed.map((report) => {
                  const match = matches.get(report.match_id);
                  const heading = `Q${match?.match_number ?? "?"} · ${teams.get(report.event_team_id) ?? "Team"}`;
                  return (
                    <ReportCard
                      key={report.id}
                      report={report}
                      heading={heading}
                      tag={
                        workspace === ALL_WORKSPACES
                          ? workspaceNumbers.get(report.silver_owl_team_id)
                          : undefined
                      }
                      onEdit={
                        canEditReport(report, authUser.id, isCoach)
                          ? () =>
                              setTarget({
                                workspaceId: report.silver_owl_team_id,
                                workspaceNumber:
                                  workspaceNumbers.get(report.silver_owl_team_id) ?? "team",
                                eventId: report.event_id,
                                divisionId: report.division_id,
                                matchId: report.match_id,
                                eventTeamId: report.event_team_id,
                                title: heading,
                                existing: report,
                              })
                          : undefined
                      }
                    />
                  );
                })}
              </div>
            )}
          </section>
        ) : null}
      </div>

      {target ? (
        <ReportDialog key={target.existing?.id} target={target} onClose={() => setTarget(null)} />
      ) : null}
    </>
  );
}
