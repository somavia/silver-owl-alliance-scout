import { createFileRoute } from "@tanstack/react-router";
import { Mail, ShieldCheck, UserRound } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { WorkspaceError, WorkspaceNotFound } from "@/components/workspace-states";
import { useAccount } from "@/hooks/use-account";
import { accountQueryOptions } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "Your account | Owls Nest" },
      {
        name: "description",
        content: "Your protected Silver Owl Robotics account and access details.",
      },
      { property: "og:title", content: "Your account | Owls Nest" },
      {
        property: "og:description",
        content: "Your protected Silver Owl Robotics account and access details.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(accountQueryOptions(context.authUser.id));
  },
  component: AccountPage,
  errorComponent: WorkspaceError,
  notFoundComponent: WorkspaceNotFound,
});

function AccountPage() {
  const { authUser, account } = useAccount();
  const roles = account.roles.length
    ? account.roles.map((role) => (role === "coach" ? "Coach" : "Scout")).join(", ")
    : "No role assigned";

  return (
    <AppShell>
      <h1 className="font-display text-3xl leading-tight font-bold tracking-[-0.04em] sm:text-4xl">
        Your account
      </h1>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="rounded-3xl border border-border bg-card p-6 shadow-card sm:p-7">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-primary">
              <UserRound className="size-5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-xl font-bold tracking-[-0.025em]">Profile</h2>
          </div>
          <dl className="mt-7 space-y-5">
            <div>
              <dt className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase">
                <Mail className="size-4" aria-hidden="true" /> Email
              </dt>
              <dd className="mt-2 text-sm font-semibold break-all">
                {authUser.email || "Not provided"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-muted-foreground uppercase">Display name</dt>
              <dd className="mt-2 text-sm font-semibold">{account.displayName || "Not set"}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-3xl border border-border bg-card p-6 shadow-card sm:p-7">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-primary">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-xl font-bold tracking-[-0.025em]">Your access</h2>
          </div>
          <p className="mt-7 text-xs font-bold text-muted-foreground uppercase">Assigned role</p>
          <p className="mt-2 font-display text-2xl font-bold tracking-[-0.03em]">{roles}</p>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            This role comes from protected Owls Nest records. It cannot be selected or changed from
            this screen.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
