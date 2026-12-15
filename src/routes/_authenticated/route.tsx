import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { LoaderCircle } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
      throw redirect({ to: "/auth" });
    }

    return {
      authUser: {
        id: data.user.id,
        email: data.user.email ?? "",
      },
    };
  },
  pendingComponent: SessionPending,
  pendingMs: 0,
  component: AuthenticatedLayout,
});

function SessionPending() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-background px-5"
      role="status"
      aria-live="polite"
    >
      <div className="text-center">
        <LoaderCircle className="mx-auto size-7 animate-spin text-primary" aria-hidden="true" />
        <p className="mt-4 text-sm font-bold">Checking your session…</p>
        <p className="mt-1 text-sm text-muted-foreground">Your workspace will open shortly.</p>
      </div>
    </div>
  );
}

function AuthenticatedLayout() {
  return <Outlet />;
}
