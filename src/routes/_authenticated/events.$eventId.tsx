import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Archive, ArchiveRestore, ArrowLeft, Info, MapPin, Pencil } from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/app-shell";
import { DivisionPanel } from "@/components/tournaments/division-panel";
import { EventFormDialog } from "@/components/tournaments/event-form-dialog";
import { MatchPanel } from "@/components/tournaments/match-panel";
import { TeamPanel } from "@/components/tournaments/team-panel";
import {
  ConfirmDialog,
  controlClass,
  primaryButtonClass,
  StatusBadge,
} from "@/components/tournaments/ui";
import { Button } from "@/components/ui/button";
import { WorkspaceError, WorkspaceNotFound, WorkspacePending } from "@/components/workspace-states";
import { useAccount } from "@/hooks/use-account";
import { useEventMutation } from "@/hooks/use-event-mutation";
import { accountQueryOptions } from "@/lib/auth";
import { formatEventDates, getDataErrorMessage } from "@/lib/tournament-rules";
import { eventDetailQueryOptions, eventsQueryOptions, setEventArchived } from "@/lib/tournaments";
import { cn } from "@/lib/utils";

const TABS = ["overview", "divisions", "teams", "matches"] as const;
type EventTab = (typeof TABS)[number];
const TAB_LABELS: Record<EventTab, string> = {
  overview: "Overview",
  divisions: "Divisions",
  teams: "Teams",
  matches: "Matches",
};

export const Route = createFileRoute("/_authenticated/events/$eventId")({
  validateSearch: (search): { tab?: EventTab } => {
    const tab = TABS.find((candidate) => candidate === search["tab"]);
    return tab && tab !== "overview" ? { tab } : {};
  },
  head: () => ({
    meta: [
      { title: "Event | Owls Nest" },
      { name: "description", content: "Divisions, teams and match schedule for this event." },
      { property: "og:title", content: "Event | Owls Nest" },
      {
        property: "og:description",
        content: "Divisions, teams and match schedule for this event.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(accountQueryOptions(context.authUser.id)),
      context.queryClient.ensureQueryData(eventsQueryOptions),
      context.queryClient.ensureQueryData(eventDetailQueryOptions(params.eventId)),
    ]);
  },
  component: EventPage,
  pendingComponent: WorkspacePending,
  errorComponent: WorkspaceError,
  notFoundComponent: WorkspaceNotFound,
});

function EventPage() {
  const { eventId } = Route.useParams();
  const { tab = "overview" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { isCoach } = useAccount();
  const { data: detail } = useSuspenseQuery(eventDetailQueryOptions(eventId));
  const { data: events } = useSuspenseQuery(eventsQueryOptions);
  const [editing, setEditing] = useState(false);
  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [archiveError, setArchiveError] = useState("");

  const { event } = detail;
  const archived = Boolean(event.archived_at);
  const archive = useEventMutation(
    eventId,
    () => setEventArchived(eventId, !archived),
    () => setConfirmingArchive(false),
  );

  const switchable = events.filter(
    (candidate) => !candidate.archived_at || candidate.id === eventId,
  );
  const seasons = [...new Set(events.flatMap((item) => (item.season ? [item.season] : [])))];
  const counts: Record<EventTab, number | null> = {
    overview: null,
    divisions: detail.divisions.length,
    teams: detail.teams.length,
    matches: detail.matches.length,
  };

  return (
    <AppShell>
      <div className="grid gap-3 sm:grid-cols-[auto_minmax(0,22rem)] sm:items-center sm:justify-between">
        <Link
          to="/dashboard"
          className="inline-flex min-h-12 items-center gap-2 justify-self-start rounded-xl pr-3 text-sm font-bold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> All events
        </Link>
        {switchable.length > 1 ? (
          <select
            aria-label="Switch event"
            className={controlClass}
            value={eventId}
            onChange={(e) =>
              void navigate({ to: "/events/$eventId", params: { eventId: e.target.value } })
            }
          >
            {switchable.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.event_name}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      <header className="mt-4 rounded-3xl border border-border bg-card p-5 shadow-card sm:p-7">
        <StatusBadge status={event.status} archived={archived} />
        <h1 className="mt-3 font-display text-2xl leading-tight font-bold tracking-[-0.035em] break-words sm:text-3xl">
          {event.event_name}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {formatEventDates(event.start_date, event.end_date)}
        </p>
        {event.location ? (
          <p className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin className="size-4" aria-hidden="true" />
            <span className="break-words">{event.location}</span>
          </p>
        ) : null}
        {isCoach ? (
          <div className="mt-5 grid gap-2 sm:flex">
            <Button type="button" onClick={() => setEditing(true)} className={primaryButtonClass}>
              <Pencil aria-hidden="true" /> Edit event
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setArchiveError("");
                setConfirmingArchive(true);
              }}
              className={primaryButtonClass}
            >
              {archived ? <ArchiveRestore aria-hidden="true" /> : <Archive aria-hidden="true" />}
              {archived ? "Restore event" : "Archive event"}
            </Button>
          </div>
        ) : null}
      </header>

      <nav aria-label="Event sections" className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {TABS.map((item) => (
          <Link
            key={item}
            to="/events/$eventId"
            params={{ eventId }}
            search={item === "overview" ? {} : { tab: item }}
            replace
            aria-current={tab === item ? "page" : undefined}
            className={cn(
              "flex min-h-14 items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              tab === item
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:border-primary/40",
            )}
          >
            {TAB_LABELS[item]}
            {counts[item] !== null ? (
              <span className="font-mono text-xs font-medium opacity-80">{counts[item]}</span>
            ) : null}
          </Link>
        ))}
      </nav>

      <div className="mt-6">
        {tab === "overview" ? (
          <section aria-labelledby="overview-heading" className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-3xl border border-border bg-card p-5 shadow-card sm:p-7">
              <h2
                id="overview-heading"
                className="font-display text-xl font-bold tracking-[-0.025em]"
              >
                Event details
              </h2>
              <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 text-sm">
                {(
                  [
                    ["Season", event.season ?? "Not set"],
                    ["VEX event ID", event.vex_event_id ?? "Not set"],
                    ["Source", event.source === "vex_import" ? "VEX Events" : "Added by hand"],
                    ["Location", event.location ?? "Not set"],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs font-bold text-muted-foreground uppercase">{label}</dt>
                    <dd className="mt-1.5 font-semibold break-words">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 self-start rounded-3xl border border-primary/15 bg-surface-tint p-5 text-sm leading-6 sm:p-7">
              <Info className="mt-0.5 size-5 text-primary" aria-hidden="true" />
              <div>
                <p className="font-bold">Official VEX Events import is not connected yet.</p>
                <p className="mt-1 text-muted-foreground">
                  Everything shown here was entered by a coach. Divisions, teams and matches can be
                  added and corrected by hand at any time.
                </p>
              </div>
            </div>
          </section>
        ) : null}
        {tab === "divisions" ? <DivisionPanel detail={detail} isCoach={isCoach} /> : null}
        {tab === "teams" ? <TeamPanel detail={detail} isCoach={isCoach} /> : null}
        {tab === "matches" ? <MatchPanel detail={detail} isCoach={isCoach} /> : null}
      </div>

      {editing ? (
        <EventFormDialog
          event={event}
          seasons={seasons}
          onOpenChange={setEditing}
          onSaved={() => setEditing(false)}
        />
      ) : null}

      {confirmingArchive ? (
        <ConfirmDialog
          open
          onOpenChange={setConfirmingArchive}
          title={archived ? "Restore this event?" : "Archive this event?"}
          description={
            archived
              ? "The event returns to the main events list."
              : "The event moves out of the main list. Nothing is deleted, and you can restore it later."
          }
          confirmLabel={archived ? "Restore event" : "Archive event"}
          pending={archive.isPending}
          error={archiveError}
          onConfirm={() =>
            archive.mutate(undefined, { onError: (e) => setArchiveError(getDataErrorMessage(e)) })
          }
        />
      ) : null}
    </AppShell>
  );
}
