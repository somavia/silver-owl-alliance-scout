import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CircleAlert, LoaderCircle, MailCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

import { AuthLayout } from "@/components/auth/auth-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAuthErrorMessage, sendPasswordReset } from "@/lib/auth";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Reset your password | Owls Nest" },
      {
        name: "description",
        content: "Request a secure Owls Nest password reset link by email.",
      },
      { property: "og:title", content: "Reset your password | Owls Nest" },
      {
        property: "og:description",
        content: "Request a secure Owls Nest password reset link by email.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");

    try {
      const normalizedEmail = email.trim();
      await sendPasswordReset(normalizedEmail);
      setSubmittedEmail(normalizedEmail);
    } catch (submitError) {
      setError(getAuthErrorMessage(submitError));
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Password recovery"
      title={submittedEmail ? "Check your email." : "Reset your password."}
      description={
        submittedEmail
          ? "Use the secure link in the email to choose a new password."
          : "Enter your account email and Supabase will send a password reset link."
      }
    >
      {submittedEmail ? (
        <div>
          <div className="rounded-2xl border border-primary/15 bg-surface-tint p-6 text-center">
            <MailCheck className="mx-auto size-9 text-primary" aria-hidden="true" />
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              If an account matches{" "}
              <span className="font-bold text-foreground">{submittedEmail}</span>, a reset link is
              on its way. The link can be used once and may expire.
            </p>
          </div>
          <Button asChild className="mt-6 min-h-14 w-full rounded-xl text-sm font-bold">
            <Link to="/auth">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to sign in
            </Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="reset-email" className="text-sm font-bold">
              Email address
            </Label>
            <Input
              id="reset-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              placeholder="you@example.com"
              className="min-h-14 rounded-xl bg-background px-4 text-base"
            />
          </div>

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
            {pending ? "Sending reset link…" : "Send reset link"}
          </Button>
          <div className="text-center">
            <Link
              to="/auth"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-bold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to sign in
            </Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
