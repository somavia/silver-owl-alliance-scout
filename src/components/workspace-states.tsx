import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { CircleAlert, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";

export function WorkspaceError({ reset }: ErrorComponentProps) {
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-7 text-center shadow-card">
        <CircleAlert className="mx-auto size-8 text-destructive" aria-hidden="true" />
        <h1 className="mt-5 font-display text-2xl font-bold">This page could not be loaded</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Check your connection and try again. Nothing has been changed.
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
          <Link to="/dashboard">Back to events</Link>
        </Button>
      </div>
    </div>
  );
}

export function WorkspaceNotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5">
      <div className="max-w-md text-center">
        <h1 className="font-display text-2xl font-bold">We couldn't find that</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          The event may have been removed, or your account may not have access to it.
        </p>
        <Button asChild className="mt-5 min-h-12 rounded-xl px-5 font-bold">
          <Link to="/dashboard">Back to events</Link>
        </Button>
      </div>
    </div>
  );
}

export function WorkspacePending() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-background px-5"
      role="status"
      aria-live="polite"
    >
      <div className="text-center">
        <LoaderCircle className="mx-auto size-7 animate-spin text-primary" aria-hidden="true" />
        <p className="mt-4 text-sm font-bold">Loading tournament information…</p>
      </div>
    </div>
  );
}
