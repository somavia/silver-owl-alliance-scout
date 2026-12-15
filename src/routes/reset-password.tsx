import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, CircleAlert, LoaderCircle } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { AuthLayout } from "@/components/auth/auth-layout";
import { PasswordField } from "@/components/auth/password-field";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getAuthErrorMessage, updatePassword } from "@/lib/auth";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password | Owls Nest" },
      {
        name: "description",
        content: "Choose a new password for your Owls Nest account using a recovery link.",
      },
      { property: "og:title", content: "Choose a new password | Owls Nest" },
      {
        property: "og:description",
        content: "Choose a new password for your Owls Nest account using a recovery link.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPasswordPage,
});

type ResetStatus = "checking" | "ready" | "invalid" | "success";

function ResetPasswordPage() {
  const [status, setStatus] = useState<ResetStatus>("checking");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const hash = window.location.hash.replace(/^#/, "");
    const recoveryType = new URLSearchParams(hash).get("type");

    if (recoveryType !== "recovery") {
      setStatus("invalid");
      return () => {
        active = false;
      };
    }

    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      setStatus(!sessionError && data.session ? "ready" : "invalid");
    });

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("The passwords do not match. Enter the same password twice.");
      return;
    }

    setPending(true);
    try {
      await updatePassword(password);
      setStatus("success");
    } catch (submitError) {
      setError(getAuthErrorMessage(submitError));
    } finally {
      setPending(false);
    }
  }

  if (status === "checking") {
    return (
      <AuthLayout
        eyebrow="Password recovery"
        title="Checking your reset link"
        description="Please wait while Owls Nest validates this recovery session."
      >
        <div className="flex min-h-44 items-center justify-center" role="status">
          <LoaderCircle className="size-7 animate-spin text-primary" aria-hidden="true" />
          <span className="sr-only">Checking your reset link</span>
        </div>
      </AuthLayout>
    );
  }

  if (status === "invalid") {
    return (
      <AuthLayout
        eyebrow="Password recovery"
        title="This link is no longer valid."
        description="The recovery link may have expired, already been used, or opened incompletely."
      >
        <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5">
          <CircleAlert className="size-6 text-destructive" aria-hidden="true" />
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Request a fresh reset link to continue. Your existing password has not been changed.
          </p>
        </div>
        <Button asChild className="mt-6 min-h-14 w-full rounded-xl text-sm font-bold">
          <Link to="/forgot-password">Request a new reset link</Link>
        </Button>
        <div className="mt-3 text-center">
          <Link
            to="/auth"
            className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-bold text-primary underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        </div>
      </AuthLayout>
    );
  }

  if (status === "success") {
    return (
      <AuthLayout
        eyebrow="Password updated"
        title="Your new password is ready."
        description="Your password was changed successfully. Continue to your protected workspace."
      >
        <div className="rounded-2xl border border-primary/15 bg-surface-tint p-6 text-center">
          <CheckCircle2 className="mx-auto size-9 text-primary" aria-hidden="true" />
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Use your email and new password the next time you sign in.
          </p>
        </div>
        <Button asChild className="mt-6 min-h-14 w-full rounded-xl text-sm font-bold">
          <Link to="/dashboard">Continue to workspace</Link>
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Password recovery"
      title="Choose a new password."
      description="Use at least 8 characters and enter the same password twice."
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <PasswordField
          id="new-password"
          label="New password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          minLength={8}
        />
        <PasswordField
          id="confirm-new-password"
          label="Confirm new password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          minLength={8}
        />

        {error ? (
          <div
            role="alert"
            className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm leading-6 text-destructive"
          >
            <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <p>{error}</p>
          </div>
        ) : null}

        <Button
          type="submit"
          disabled={pending}
          className="min-h-14 w-full rounded-xl text-sm font-bold"
        >
          {pending ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
          {pending ? "Updating password…" : "Update password"}
        </Button>
      </form>
    </AuthLayout>
  );
}
