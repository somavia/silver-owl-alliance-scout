import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check } from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/app-shell";
import { NoteCard, NotesSection } from "@/components/scouting/notes-section";
import { ReportCard, ReportDialog, type ReportTarget } from "@/components/scouting/reports";
import { StatusToggles } from "@/components/scouting/team-directory";
import { Pill, WorkspacePicker } from "@/components/scouting/ui";
import { WorkspaceError, WorkspaceNotFound, WorkspacePending } from "@/components/workspace-states";
import { useAccount } from "@/hooks/use-account";
import { accountQueryOptions } from "@/lib/auth";
import { teamHistoryQueryOptions, workspacesQueryOptions, type Report } from "@/lib/scouting";
import {
  ALL_WORKSPACES,
  canEditReport,
  formatWhen,
  inWorkspace,
  lastObservedAt,
  resolveWorkspace,
} from "@/lib/scouting-rules";
import { formatEventDates, formatMatchTime } from "@/lib/tournament-rules";
import { eventDetailQueryOptions, eventsQueryOptions } from "@/lib/tournaments";
import { cn } from "@/lib/utils";

const TITLE = "Team profile | Owls Nest";
const DESCRIPTION = "Match schedule, scouting reports and written notes for one VEX team.";

export const Route = createFileRoute("/_authenticated/teams/$eventTeamId")({
  validateSearch: (search: Record<string, unknown>): { ws?: string } => {
    const ws = search["ws"];
    return typeof ws === "string" && ws ? { ws } : {};
  },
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
  loader: async ({ context, params }) => {
    const [history] = await Promise.all([
      context.queryClient.ensureQueryData(teamHistoryQueryOptions(params.eventTeamId)),
      context.queryClient.ensureQueryData(accountQueryOptions(context.authUser.id)),
      context.queryClient.ensureQueryData(workspacesQueryOptions),
      context.queryClient.ensureQueryData(eventsQueryOptions),
    ]);
    await context.queryClient.ensureQueryData(eventDetailQueryOptions(history.team.event_id));
  },
  component: TeamProfilePage,
  pendingComponent: WorkspacePending,
  errorComponent: WorkspaceError,
  notFoundComponent: WorkspaceNotFound,
});

const sectionClass = "mt-5 rounded-3xl border border-border bg-card p-4 shadow-card sm:p-6";
const headingClass = "font-display text-lg font-bold tracking-[-0.02em]";

function TeamProfilePage() {
  const { eventTeamId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { isCoach, authUser } = useAccount();
  const { data: workspaces } = useSuspenseQuery(workspacesQueryOptions);
  const { data: events } = useSuspenseQuery(eventsQueryOptions);
  const { data: history } = useSuspenseQuery(teamHistoryQueryOptions(eventTeamId));
  const { team } = history;
  const { data: detail } = useSuspenseQuery(eventDetailQueryOptions(team.event_id));
  const [target, setTarget] = useState<ReportTarget | null>(null);

  const workspace = resolveWorkspace(workspaces, search.ws, isCoach);
  const all = workspace === ALL_WORKSPACES;
  const current = workspaces.find((item) => item.id === workspace) ?? null;
  const workspaceNumbers = new Map(workspaces.map((item) => [item.id, item.team_number]));
  const tagFor = (row: { silver_owl_team_id: string }) =>
    all ? workspaceNumbers.get(row.silver_owl_team_id) : undefined;

  const reports = inWorkspace(history.reports, workspace);
  const notes = inWorkspace(history.notes, workspace);
  const statuses = inWorkspace(history.statuses, workspace);
  const eventReports = reports.filter((report) => report.event_team_id === team.id);
  const eventNotes = notes.filter((note) => note.event_team_id === team.id);
  const lastObserved = lastObservedAt([...reports, ...notes]);

  const eventById = new Map(events.map((event) => [event.id, event]));
  const divisionNames = detail.divisions
    .filter((division) => team.divisionIds.includes(division.id))
    .map((division) => division.division_name);
  const schedule = detail.matches.filter(
    (match) => match.red.includes(team.id) || match.blue.includes(team.id),
  );
  const numberOf = (id: string) =>
    detail.teams.find((candidate) => candidate.id === id)?.vex_team_number ?? "?";
  const earlier = history.appearances
    .filter((appearance) => appearance.id !== team.id)
    .map((appearance) => ({
      ...appearance,
      event: eventById.get(appearance.event_id),
      reports: reports.filter((report) => report.event_team_id === appearance.id),
      notes: notes.filter((note) => note.event_team_id === appearance.id),
    }))
    .sort((a, b) => (b.event?.start_date ?? "").localeCompare(a.event?.start_date ?? ""));
  const observedEarlier = earlier.filter((item) => item.reports.length + item.notes.length > 0);

  const reportHeading = (report: Report) => `Q${history.matchNumbers[report.match_id] ?? "?"}`;
  const editReport = (report: Report) =>
    canEditReport(report, authUser.id, isCoach)
      ? () =>
          setTarget({
            workspaceId: report.silver_owl_team_id,
            workspaceNumber: workspaceNumbers.get(report.silver_owl_team_id) ?? "team",
            eventId: report.event_id,
            divisionId: report.division_id,
            matchId: report.match_id,
            eventTeamId: report.event_team_id,
            title: `${reportHeading(report)} · ${team.vex_team_number}`,
            existing: report,
          })
      : undefined;

  return (
    <AppShell>
      <Link
        to="/scouting"
        search={{ view: "teams", event: team.event_id, ...(workspace ? { ws: workspace } : {}) }}
        className="inline-flex min-h-12 items-center gap-2 rounded-xl pr-3 text-sm font-bold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> All teams
      </Link>

      <header className="mt-2 rounded-3xl border border-border bg-card p-5 shadow-card sm:p-7">
        <div className="flex flex-wrap gap-1.5">
          {statuses.some((status) => status.dnp) ? <Pill tone="warn">DNP</Pill> : null}
          {statuses.some((status) => status.flagged) ? <Pill tone="mark">Flagged</Pill> : null}
        </div>
        <h1 className="mt-2 font-mono text-3xl leading-tight font-bold sm:text-4xl">
          {team.vex_team_number}
        </h1>
        <p className="mt-1 text-base font-semibold break-words">{team.team_name}</p>
        {team.organization_name ? (
          <p className="text-sm break-words text-muted-foreground">{team.organization_name}</p>
        ) : null}
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 text-sm md:grid-cols-4">
          {(
            [
              ["Event", detail.event.event_name],
              ["Division", divisionNames.join(", ") || "Not assigned"],
              ["Reports submitted", String(reports.length)],
              ["Last observed", lastObserved ? formatWhen(lastObserved) : "Not yet"],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs font-bold text-muted-foreground uppercase">{label}</dt>
              <dd className="mt-1 font-semibold break-words">{value}</dd>
            </div>
          ))}
        </dl>
        {workspace === null ? null : (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <WorkspacePicker
              workspaces={workspaces}
              value={workspace}
              allowAll={isCoach}
              onChange={(ws) => void navigate({ to: ".", search: { ws }, replace: true })}
            />
            {all ? (
              <p className="self-end text-sm leading-6 text-muted-foreground">
                Choose one Silver Owl team to flag this team, mark it DNP or write about it.
              </p>
            ) : (
              <div className="self-end">
                <StatusToggles
                  workspace={workspace}
                  eventId={team.event_id}
                  eventTeamId={team.id}
                  teamNumber={team.vex_team_number}
                  flagged={statuses.some((status) => status.flagged)}
                  dnp={statuses.some((status) => status.dnp)}
                />
              </div>
            )}
          </div>
        )}
      </header>

      <h2 className="mt-8 font-display text-2xl font-bold tracking-[-0.03em]">Current event</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {detail.event.event_name} ·{" "}
        {formatEventDates(detail.event.start_date, detail.event.end_date)}
      </p>

      <section aria-labelledby="schedule-heading" className={sectionClass}>
        <h3 id="schedule-heading" className={headingClass}>
          Match schedule <span className="font-mono text-sm font-medium">{schedule.length}</span>
        </h3>
        {schedule.length === 0 ? (
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            No scheduled matches for this team yet. They appear once the schedule is published and
            synced.
          </p>
        ) : (
          <ul className="mt-3 grid gap-2 lg:grid-cols-2">
            {schedule.map((match) => {
              const onRed = match.red.includes(team.id);
              const partners = (onRed ? match.red : match.blue).filter((id) => id !== team.id);
              const opponents = onRed ? match.blue : match.red;
              const mine = current
                ? eventReports.find(
                    (report) =>
                      report.match_id === match.id &&
                      report.created_by === authUser.id &&
                      report.silver_owl_team_id === current.id,
                  )
                : undefined;
              return (
                <li key={match.id}>
                  <button
                    type="button"
                    disabled={!current}
                    aria-label={`${mine ? "Edit your report on" : "Scout"} ${team.vex_team_number} in Q${match.match_number}`}
                    onClick={() =>
                      current &&
                      setTarget({
                        workspaceId: current.id,
                        workspaceNumber: current.team_number,
                        eventId: team.event_id,
                        divisionId: match.division_id,
                        matchId: match.id,
                        eventTeamId: team.id,
                        title: `Q${match.match_number} · ${team.vex_team_number}`,
                        existing: mine ?? null,
                      })
                    }
                    className={cn(
                      "grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3 text-left transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:opacity-80",
                      onRed
                        ? "border-alliance-red/35 bg-alliance-red-soft"
                        : "border-alliance-blue/35 bg-alliance-blue-soft",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block font-bold">
                        Q{match.match_number} · {onRed ? "Red" : "Blue"} alliance
                      </span>
                      <span className="block text-xs leading-5 break-words text-muted-foreground">
                        {formatMatchTime(match.scheduled_at)}
                        {partners.length > 0 ? ` · with ${partners.map(numberOf).join(", ")}` : ""}
                        {opponents.length > 0 ? ` · vs ${opponents.map(numberOf).join(", ")}` : ""}
                      </span>
                    </span>
                    {mine ? (
                      <Check className="size-5 shrink-0 text-primary" aria-hidden="true" />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="reports-heading" className={sectionClass}>
        <h3 id="reports-heading" className={headingClass}>
          Match scouting reports{" "}
          <span className="font-mono text-sm font-medium">{eventReports.length}</span>
        </h3>
        {eventReports.length === 0 ? (
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            No reports for this team at this event yet.
          </p>
        ) : (
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {eventReports.map((report) => (
              <ReportCard
                key={report.id}
                report={report}
                heading={reportHeading(report)}
                tag={tagFor(report)}
                onEdit={editReport(report)}
              />
            ))}
          </div>
        )}
      </section>

      <div className={sectionClass}>
        <NotesSection
          notes={eventNotes}
          workspaceId={current?.id ?? null}
          workspaceNumber={current?.team_number ?? ""}
          eventId={team.event_id}
          eventTeamId={team.id}
          tagFor={tagFor}
        />
      </div>

      <h2 className="mt-8 font-display text-2xl font-bold tracking-[-0.03em]">
        Historical observations
      </h2>
      <section aria-labelledby="participation-heading" className={sectionClass}>
        <h3 id="participation-heading" className={headingClass}>
          Event participation
        </h3>
        <ul className="mt-3 grid gap-2">
          {[{ id: team.id, event: eventById.get(team.event_id) }, ...earlier].map((item) => (
            <li key={item.id}>
              <Link
                to="/teams/$eventTeamId"
                params={{ eventTeamId: item.id }}
                search={workspace ? { ws: workspace } : {}}
                aria-current={item.id === team.id ? "page" : undefined}
                className="block min-h-12 rounded-xl border border-border px-3 py-2 text-sm font-semibold break-words hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-[current=page]:bg-secondary"
              >
                {item.event?.event_name ?? "Earlier event"}
                <span className="block text-xs font-normal text-muted-foreground">
                  {item.event
                    ? formatEventDates(item.event.start_date, item.event.end_date)
                    : "Details unavailable"}
                  {item.id === team.id ? " · this event" : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      {observedEarlier.length === 0 ? (
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          Nothing recorded about {team.vex_team_number} at earlier events yet. Reports and notes
          from this event stay here when the next event begins.
        </p>
      ) : (
        observedEarlier.map((item) => (
          <section
            key={item.id}
            aria-label={item.event?.event_name ?? "Earlier event"}
            className={sectionClass}
          >
            <h3 className={headingClass}>{item.event?.event_name ?? "Earlier event"}</h3>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              {item.reports.map((report) => (
                <ReportCard
                  key={report.id}
                  report={report}
                  heading={reportHeading(report)}
                  tag={tagFor(report)}
                  onEdit={editReport(report)}
                />
              ))}
              {item.notes.map((note) => (
                <NoteCard key={note.id} note={note} tag={tagFor(note)} />
              ))}
            </div>
          </section>
        ))
      )}

      {target ? (
        <ReportDialog
          key={`${target.matchId}-${target.existing?.id ?? "new"}`}
          target={target}
          onClose={() => setTarget(null)}
        />
      ) : null}
    </AppShell>
  );
}
