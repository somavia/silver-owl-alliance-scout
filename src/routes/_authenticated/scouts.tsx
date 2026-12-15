import { createFileRoute } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { ScoutManagement } from "@/components/scouts/scout-management";
import { EmptyState } from "@/components/tournaments/ui";
import { WorkspaceError, WorkspaceNotFound, WorkspacePending } from "@/components/workspace-states";
import { useAccount } from "@/hooks/use-account";
import { accountQueryOptions } from "@/lib/auth";
import { scoutInvitationsQueryOptions } from "@/lib/scout-invitations";
import { scoutRosterQueryOptions } from "@/lib/scout-management";

const TITLE = "Scout management | Owls Nest";
const DESCRIPTION =
  "Onboard Silver Owl Robotics students and assign scouts to their team scouting workspaces.";

export const Route = createFileRoute("/_authenticated/scouts")({
  validateSearch: (search: Record<string, unknown>): { team?: string } => {
    const team = search["team"];
    return typeof team === "string" && team ? { team } : {};
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    const account = await context.queryClient.ensureQueryData(
      accountQueryOptions(context.authUser.id),
    );
    // The database refuses this list for anyone but a coach, so scouts never request it.
    if (account.roles.includes("coach")) {
      await Promise.all([
        context.queryClient.ensureQueryData(scoutRosterQueryOptions),
        context.queryClient.ensureQueryData(scoutInvitationsQueryOptions),
      ]);
    }
  },
  component: ScoutsPage,
  pendingComponent: WorkspacePending,
  errorComponent: WorkspaceError,
  notFoundComponent: WorkspaceNotFound,
});

function ScoutsPage() {
  const { isCoach } = useAccount();
  const { team } = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <AppShell>
      <p className="font-mono text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
        Scout management
      </p>
      <h1 className="mt-2 font-display text-3xl leading-tight font-bold tracking-[-0.04em] sm:text-4xl">
        Scouts and teams
      </h1>
      {isCoach ? (
        <>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Choose a team to see its scouts. Scouts only see the workspaces of teams they are
            actively assigned to; roles cannot be changed here.
          </p>
          <div className="mt-8">
            <ScoutManagement
              selectedTeamId={team}
              onSelectTeam={(teamId) =>
                void navigate({ to: ".", search: { team: teamId }, replace: true })
              }
            />
          </div>
        </>
      ) : (
        <div className="mt-8">
          <EmptyState icon={ShieldAlert} title="Coaches only">
            Only coaches can manage scouts and team assignments. Ask a coach if you need to be added
            to a team.
          </EmptyState>
        </div>
      )}
    </AppShell>
  );
}
