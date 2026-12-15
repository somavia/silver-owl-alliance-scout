import { useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  useNavigate,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import {
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  LogOut,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useState } from "react";

import { OwlMark } from "@/components/owl-mark";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { accountQueryOptions, getAuthErrorMessage } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Your workspace | Owls Nest" },
      {
        name: "description",
        content: "Your protected Silver Owl Robotics account and access details.",
      },
      { property: "og:title", content: "Your workspace | Owls Nest" },
      {
        property: "og:description",
        content: "Your protected Silver Owl Robotics account and access details.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(accountQueryOptions(context.authUser.id)),
  component: DashboardPage,
  errorComponent: AccountError,
  notFoundComponent: AccountNotFound,
});

function DashboardPage() {
  const navigate = useNavigate();
  const { authUser, queryClient } = Route.useRouteContext();
  const { data: account } = useSuspenseQuery(accountQueryOptions(authUser.id));
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  async function handleSignOut() {
    setSigningOut(true);
    setSignOutError("");

    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      await navigate({ to: "/auth", replace: true });
    } catch (error) {
      setSignOutError(getAuthErrorMessage(error));
      setSigningOut(false);
    }
  }

  const roles = account.roles.length
    ? account.roles.map((role) => (role === "coach" ? "Coach" : "Scout")).join(", ")
    : "No role assigned";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/80 bg-card/85">
        <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-3 px-5 py-3 sm:px-8 lg:px-10">
          <Link
            to="/dashboard"
            aria-label="Owls Nest workspace"
            className="flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            <OwlMark className="size-11 shrink-0 text-primary" />
            <span className="min-w-0">
              <span className="block truncate font-display text-lg font-bold tracking-[-0.03em]">
                Owls Nest
              </span>
              <span className="block truncate font-mono text-[9px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
                Account workspace
              </span>
            </span>
          </Link>
          <Button
            type="button"
            variant="outline"
            onClick={handleSignOut}
            disabled={signingOut}
            className="min-h-12 shrink-0 rounded-xl px-4 text-sm font-bold"
          >
            {signingOut ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="size-4" aria-hidden="true" />
            )}
            {signingOut ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14 lg:px-10">
        {signOutError ? (
          <div
            role="alert"
            className="mb-6 grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm leading-6 text-destructive"
          >
            <CircleAlert className="mt-0.5 size-5" aria-hidden="true" />
            <p>{signOutError}</p>
          </div>
        ) : null}

        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-card px-3 py-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-primary uppercase">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            Authenticated workspace
          </div>
          <h1 className="mt-6 font-display text-4xl leading-tight font-bold tracking-[-0.05em] text-balance sm:text-5xl">
            Welcome{account.displayName ? `, ${account.displayName}` : " to Owls Nest"}.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
            Your account and protected access are ready. Tournament tools will be introduced in
            their own focused stages.
          </p>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          <section className="rounded-3xl border border-border bg-card p-6 shadow-card sm:p-7">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-primary">
                <UserRound className="size-5" aria-hidden="true" />
              </span>
              <h2 className="font-display text-xl font-bold tracking-[-0.025em]">Your account</h2>
            </div>
            <dl className="mt-7 space-y-5">
              <div>
                <dt className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase">
                  <Mail className="size-4" aria-hidden="true" /> Email
                </dt>
                <dd className="mt-2 break-all text-sm font-semibold">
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
              This role comes from protected Owls Nest records. It cannot be selected or changed
              from this screen.
            </p>
          </section>
        </div>

        <section className="mt-6 overflow-hidden rounded-3xl border border-primary/10 bg-surface-tint">
          <div className="grid gap-5 p-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:p-8">
            <span className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground">
              <CalendarDays className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-primary uppercase">
                Stage 01 · Tournament management
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.035em]">
                Tournament tools are not built yet.
              </h2>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
                This protected workspace is intentionally limited to authentication and account
                access. No event, scouting, or alliance-selection data is being shown or invented.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function AccountError({ reset }: ErrorComponentProps) {
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-7 text-center shadow-card">
        <CircleAlert className="mx-auto size-8 text-destructive" aria-hidden="true" />
        <h1 className="mt-5 font-display text-2xl font-bold">Your account could not be loaded</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Check your connection and try again. No account records have been changed.
        </p>
        <Button
          type="button"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
          className="mt-6 min-h-12 w-full rounded-xl font-bold"
        >
          Try again
        </Button>
        <Button asChild variant="outline" className="mt-3 min-h-12 w-full rounded-xl font-bold">
          <Link to="/auth">Back to sign in</Link>
        </Button>
      </div>
    </div>
  );
}

function AccountNotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5">
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold">Workspace page not found</h1>
        <Button asChild className="mt-5 min-h-12 rounded-xl font-bold">
          <Link to="/dashboard">Return to your workspace</Link>
        </Button>
      </div>
    </div>
  );
}
