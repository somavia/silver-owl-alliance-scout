import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CalendarDays, ChevronRight, CloudDownload, Info, MapPin, Plus } from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/app-shell";
import { EventFormDialog } from "@/components/tournaments/event-form-dialog";
import { VexImportDialog } from "@/components/tournaments/vex-sync";
import { EmptyState, primaryButtonClass, StatusBadge } from "@/components/tournaments/ui";
import { Button } from "@/components/ui/button";
import { WorkspaceError, WorkspaceNotFound, WorkspacePending } from "@/components/workspace-states";
import { useAccount } from "@/hooks/use-account";
import { accountQueryOptions } from "@/lib/auth";
import { formatEventDates, groupEvents } from "@/lib/tournament-rules";
import { eventsQueryOptions, scoutAccessQueryOptions, type EventSummary } from "@/lib/tournaments";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Events | Owls Nest" },
      {
        name: "description",
        content: "Active, upcoming and completed VEX tournaments for Silver Owl Robotics.",
      },
      { property: "og:title", content: "Events | Owls Nest" },
      {
        property: "og:description",
        content: "Active, upcoming and completed VEX tournaments for Silver Owl Robotics.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(accountQueryOptions(context.authUser.id)),
      context.queryClient.ensureQueryData(eventsQueryOptions),
      context.queryClient.ensureQueryData(scoutAccessQueryOptions(context.authUser.id)),
    ]);
  },
  component: DashboardPage,
  pendingComponent: WorkspacePending,
  errorComponent: WorkspaceError,
  notFoundComponent: WorkspaceNotFound,
});

function DashboardPage() {
  const navigate = useNavigate();
  const { authUser, account, isCoach } = useAccount();
  const { data: events } = useSuspenseQuery(eventsQueryOptions);
  const { data: hasScoutAccess } = useSuspenseQuery(scoutAccessQueryOptions(authUser.id));
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const groups = groupEvents(events);
  const visibleCount = events.length - groups.archived.length;
  const seasons = [...new Set(events.flatMap((event) => (event.season ? [event.season] : [])))];

  return (
    <AppShell>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-primary uppercase">
            Tournament management
          </p>
          <h1 className="mt-2 font-display text-3xl leading-tight font-bold tracking-[-0.04em] sm:text-4xl">
            Events
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {account.displayName ? `Welcome, ${account.displayName}. ` : ""}
            Choose an event to see its divisions, teams and match schedule.
          </p>
        </div>
        {isCoach ? (
          <div className="grid gap-2 sm:flex">
            <Button
              type="button"
              variant="outline"
              onClick={() => setImporting(true)}
              className={primaryButtonClass}
            >
              <CloudDownload aria-hidden="true" /> Import from VEX Events
            </Button>
            <Button type="button" onClick={() => setCreating(true)} className={primaryButtonClass}>
              <Plus aria-hidden="true" /> New event
            </Button>
          </div>
        ) : null}
      </div>

      {!isCoach && !hasScoutAccess ? (
        <div className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-2xl border border-primary/15 bg-surface-tint p-4 text-sm leading-6">
          <Info className="mt-0.5 size-5 text-primary" aria-hidden="true" />
          <p>
            Your account isn't assigned to an active Silver Owl team yet, so tournament information
            is hidden. Ask a coach to add you to a team.
          </p>
        </div>
      ) : null}

      {visibleCount === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={CalendarDays}
            title="No events yet"
            action={
              isCoach ? (
                <Button
                  type="button"
                  onClick={() => setCreating(true)}
                  className={primaryButtonClass}
                >
                  <Plus aria-hidden="true" /> Create the first event
                </Button>
              ) : undefined
            }
          >
            {isCoach
              ? "Import an official event from VEX Events, or create one by hand and add its divisions, teams and matches."
              : "Events appear here once a coach adds them."}
          </EmptyState>
        </div>
      ) : (
        <div className="mt-8 grid gap-9">
          <EventSection title="Active now" events={groups.active}>
            No event is active right now. Upcoming and completed events are listed below.
          </EventSection>
          <EventSection title="Upcoming" events={groups.upcoming}>
            No upcoming events are scheduled.
          </EventSection>
          <EventSection title="Completed" events={groups.completed}>
            No events have been completed yet.
          </EventSection>
          {groups.cancelled.length > 0 ? (
            <EventSection title="Cancelled" events={groups.cancelled}>
              {null}
            </EventSection>
          ) : null}
        </div>
      )}

      {groups.archived.length > 0 ? (
        <div className="mt-9">
          <Button
            type="button"
            variant="outline"
            aria-expanded={showArchived}
            onClick={() => setShowArchived((current) => !current)}
            className={primaryButtonClass}
          >
            {showArchived ? "Hide" : "Show"} archived events ({groups.archived.length})
          </Button>
          {showArchived ? (
            <div className="mt-5">
              <EventSection title="Archived" events={groups.archived}>
                {null}
              </EventSection>
            </div>
          ) : null}
        </div>
      ) : null}

      {importing ? (
        <VexImportDialog
          onOpenChange={setImporting}
          onImported={(eventId) => {
            setImporting(false);
            void navigate({ to: "/events/$eventId", params: { eventId } });
          }}
        />
      ) : null}

      {creating ? (
        <EventFormDialog
          event={null}
          seasons={seasons}
          onOpenChange={setCreating}
          onSaved={(eventId) => {
            setCreating(false);
            void navigate({ to: "/events/$eventId", params: { eventId } });
          }}
        />
      ) : null}
    </AppShell>
  );
}

function EventSection({
  title,
  events,
  children,
}: {
  title: string;
  events: EventSummary[];
  children: React.ReactNode;
}) {
  const headingId = `events-${title.toLowerCase().replace(/\s+/g, "-")}`;

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="font-display text-lg font-bold tracking-[-0.02em]">
        {title}{" "}
        <span className="font-mono text-sm font-medium text-muted-foreground">{events.length}</span>
      </h2>
      {events.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-border bg-card/60 p-4 text-sm leading-6 text-muted-foreground">
          {children}
        </p>
      ) : (
        <ul className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {events.map((event) => (
            <li key={event.id}>
              <Link
                to="/events/$eventId"
                params={{ eventId: event.id }}
                className="grid h-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-3xl border border-border bg-card p-5 shadow-card transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <div className="min-w-0">
                  <StatusBadge status={event.status} archived={Boolean(event.archived_at)} />
                  <p className="mt-3 font-display text-lg leading-snug font-bold tracking-[-0.02em] break-words">
                    {event.event_name}
                  </p>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    {formatEventDates(event.start_date, event.end_date)}
                  </p>
                  {event.location ? (
                    <p className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-1.5 text-sm text-muted-foreground">
                      <MapPin className="size-4" aria-hidden="true" />
                      <span className="truncate">{event.location}</span>
                    </p>
                  ) : null}
                  <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                    {(
                      [
                        ["Divisions", event.divisionCount],
                        ["Teams", event.teamCount],
                        ["Matches", event.matchCount],
                      ] as const
                    ).map(([label, count]) => (
                      <div key={label} className="rounded-xl bg-muted px-2 py-2">
                        <dd className="font-mono text-base font-semibold">{count}</dd>
                        <dt className="text-[11px] text-muted-foreground">{label}</dt>
                      </div>
                    ))}
                  </dl>
                </div>
                <ChevronRight
                  className="size-5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
