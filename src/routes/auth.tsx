import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, CircleAlert, KeyRound, LoaderCircle, MailCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

import { ActivateAccount } from "@/components/auth/activate-account";
import { AuthLayout } from "@/components/auth/auth-layout";
import { PasswordField } from "@/components/auth/password-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  authUserQueryOptions,
  getAuthErrorMessage,
  registerWithEmail,
  signInWithEmail,
} from "@/lib/auth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in or register | Owls Nest" },
      {
        name: "description",
        content: "Sign in to Owls Nest or create a Silver Owl Robotics scout account.",
      },
      { property: "og:title", content: "Account access | Owls Nest" },
      {
        property: "og:description",
        content: "Secure access for Silver Owl Robotics tournament scouting.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

type AuthMode = "sign-in" | "register" | "activate";

function AuthPage() {
  const navigate = useNavigate();
  const { data: user, isPending: checkingUser } = useQuery(authUserQueryOptions);
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [confirmationEmail, setConfirmationEmail] = useState("");

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setPassword("");
    setConfirmPassword("");
    setError("");
    setConfirmationEmail("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (mode === "register" && password !== confirmPassword) {
      setError("The passwords do not match. Enter the same password twice.");
      return;
    }

    setPending(true);
    try {
      if (mode === "sign-in") {
        await signInWithEmail(email.trim(), password);
        await navigate({ to: "/dashboard" });
      } else {
        const result = await registerWithEmail(displayName, email.trim(), password);
        if (result === "signed-in") {
          await navigate({ to: "/dashboard" });
        } else {
          setConfirmationEmail(email.trim());
        }
      }
    } catch (submitError) {
      setError(getAuthErrorMessage(submitError));
    } finally {
      setPending(false);
    }
  }

  if (checkingUser) {
    return (
      <AuthLayout
        eyebrow="Account access"
        title="Checking your session"
        description="Please wait while Owls Nest confirms your account status."
      >
        <div className="flex min-h-44 items-center justify-center" role="status">
          <LoaderCircle className="size-7 animate-spin text-primary" aria-hidden="true" />
          <span className="sr-only">Checking your session</span>
        </div>
      </AuthLayout>
    );
  }

  if (user) {
    return (
      <AuthLayout
        eyebrow="Signed in"
        title="Your session is active."
        description="Continue to your protected Owls Nest account workspace."
      >
        <div className="rounded-2xl border border-primary/15 bg-surface-tint p-5">
          <p className="text-sm font-bold">Signed in as</p>
          <p className="mt-1 break-all text-sm text-muted-foreground">{user.email}</p>
        </div>
        <Button asChild className="mt-5 min-h-14 w-full rounded-xl text-sm font-bold">
          <Link to="/dashboard">
            Open workspace
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      </AuthLayout>
    );
  }

  if (confirmationEmail) {
    return (
      <AuthLayout
        eyebrow="Registration received"
        title="Check your email."
        description="Your account is not signed in until you confirm the email address."
      >
        <div className="rounded-2xl border border-primary/15 bg-surface-tint p-6 text-center">
          <MailCheck className="mx-auto size-9 text-primary" aria-hidden="true" />
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Open the confirmation link sent to
          </p>
          <p className="mt-1 break-all text-sm font-bold">{confirmationEmail}</p>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            After confirming, return here and sign in with your email and password.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => changeMode("sign-in")}
          className="mt-5 min-h-14 w-full rounded-xl text-sm font-bold"
        >
          Back to sign in
        </Button>
      </AuthLayout>
    );
  }

  if (mode === "activate") {
    return (
      <AuthLayout
        eyebrow="Coach-issued code"
        title="Activate your account."
        description="Enter your name, email and the activation code your coach gave you, then choose a password."
      >
        <ActivateAccount onBack={() => changeMode("sign-in")} />
      </AuthLayout>
    );
  }

  const registering = mode === "register";

  return (
    <AuthLayout
      eyebrow={registering ? "Create your account" : "Welcome back"}
      title={registering ? "Join Owls Nest." : "Sign in to your workspace."}
      description={
        registering
          ? "Register with your email. The existing signup process creates your scout profile and role."
          : "Use your email and password to access your protected account."
      }
    >
      <div
        className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1"
        role="group"
        aria-label="Account access type"
      >
        <button
          type="button"
          aria-pressed={!registering}
          onClick={() => changeMode("sign-in")}
          className={`min-h-12 rounded-lg px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
            !registering ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          aria-pressed={registering}
          onClick={() => changeMode("register")}
          className={`min-h-12 rounded-lg px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
            registering ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
          }`}
        >
          Create account
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-7 space-y-5">
        {registering ? (
          <div className="space-y-2">
            <Label htmlFor="display-name" className="text-sm font-bold">
              Display name <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="display-name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              autoComplete="name"
              maxLength={120}
              placeholder="How your team will know you"
              className="min-h-14 rounded-xl bg-background px-4 text-base"
            />
          </div>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="email" className="text-sm font-bold">
            Email address
          </Label>
          <Input
            id="email"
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

        <PasswordField
          id="password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete={registering ? "new-password" : "current-password"}
          minLength={registering ? 8 : undefined}
        />

        {registering ? (
          <PasswordField
            id="confirm-password"
            label="Confirm password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
            minLength={8}
          />
        ) : null}

        {!registering ? (
          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-bold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Forgot password?
            </Link>
          </div>
        ) : null}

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
          {pending
            ? registering
              ? "Creating account…"
              : "Signing in…"
            : registering
              ? "Create account"
              : "Sign in"}
        </Button>
      </form>

      <Button
        type="button"
        variant="outline"
        onClick={() => changeMode("activate")}
        className="mt-5 h-auto min-h-14 w-full rounded-xl px-4 py-3 text-sm font-bold whitespace-normal"
      >
        <KeyRound className="size-5 shrink-0" aria-hidden="true" />
        Activate with a coach code
      </Button>

      <p className="mt-6 text-center text-xs leading-5 text-muted-foreground">
        New accounts receive the default scout role. Coach access is never self-assigned.
      </p>
    </AuthLayout>
  );
}
