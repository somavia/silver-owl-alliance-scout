import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  CalendarDays,
  CircleAlert,
  ClipboardCheck,
  LoaderCircle,
  LogOut,
  UserRound,
  Users,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { OwlMark } from "@/components/owl-mark";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/hooks/use-account";
import { supabase } from "@/integrations/supabase/client";
import { getAuthErrorMessage } from "@/lib/auth";

const navLinkClass =
  "inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[status=active]:bg-secondary data-[status=active]:text-primary";

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isCoach } = useAccount();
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

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-card/95 backdrop-blur-sm">
        <div className="mx-auto grid min-h-16 max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-2 sm:px-8 lg:px-10">
          <Link
            to="/dashboard"
            aria-label="Owls Nest events"
            className="flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            <OwlMark className="size-10 shrink-0 text-primary" />
            <span className="min-w-0">
              <span className="block truncate font-display text-lg leading-tight font-bold tracking-[-0.03em]">
                Owls Nest
              </span>
              <span className="block truncate font-mono text-[9px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
                {isCoach ? "Coach" : "Scout"} workspace
              </span>
            </span>
          </Link>
          <nav aria-label="Workspace" className="flex shrink-0 items-center gap-1">
            <Link to="/dashboard" className={navLinkClass}>
              <CalendarDays className="size-5" aria-hidden="true" />
              <span className="hidden md:inline">Events</span>
              <span className="sr-only md:hidden">Events</span>
            </Link>
            <Link to="/scouting" className={navLinkClass}>
              <ClipboardCheck className="size-5" aria-hidden="true" />
              <span className="hidden md:inline">Scouting</span>
              <span className="sr-only md:hidden">Scouting</span>
            </Link>
            {isCoach ? (
              <Link to="/scouts" className={navLinkClass}>
                <Users className="size-5" aria-hidden="true" />
                <span className="hidden md:inline">Scouts</span>
                <span className="sr-only md:hidden">Scouts</span>
              </Link>
            ) : null}
            <Link to="/account" className={navLinkClass}>
              <UserRound className="size-5" aria-hidden="true" />
              <span className="hidden md:inline">Account</span>
              <span className="sr-only md:hidden">Account</span>
            </Link>
            <Button
              type="button"
              variant="outline"
              onClick={handleSignOut}
              disabled={signingOut}
              className="min-h-12 min-w-12 rounded-xl px-3 text-sm font-bold"
            >
              {signingOut ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="size-4" aria-hidden="true" />
              )}
              <span className="hidden md:inline">{signingOut ? "Signing out…" : "Sign out"}</span>
              <span className="sr-only md:hidden">Sign out</span>
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-10 lg:px-10">
        {signOutError ? (
          <div
            role="alert"
            className="mb-6 grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm leading-6 text-destructive"
          >
            <CircleAlert className="mt-0.5 size-5" aria-hidden="true" />
            <p>{signOutError}</p>
          </div>
        ) : null}
        {children}
      </main>
    </div>
  );
}
