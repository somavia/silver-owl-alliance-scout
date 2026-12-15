import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, LoaderCircle } from "lucide-react";

import { authUserQueryOptions } from "@/lib/auth";

export function AuthEntryLink() {
  const { data: user, isPending } = useQuery(authUserQueryOptions);

  if (isPending) {
    return (
      <span className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs font-bold text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        Checking…
      </span>
    );
  }

  return (
    <Link
      to={user ? "/dashboard" : "/auth"}
      className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground shadow-card transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:px-5 sm:text-sm"
    >
      {user ? "Open workspace" : "Sign in"}
      <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  );
}
