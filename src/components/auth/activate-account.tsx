import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { useState, type FormEvent } from "react";

import { PasswordField } from "@/components/auth/password-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAuthErrorMessage, signInWithEmail } from "@/lib/auth";
import { activateStudentFn, checkStudentActivationFn } from "@/lib/student-activation.functions";

const NO_MATCH =
  "Those details don't match. Check your name, email and activation code exactly as your coach gave them, or ask your coach for a new code.";
const UNAVAILABLE = "We couldn't check that right now. Try again in a moment.";
const inputClass = "min-h-14 rounded-xl bg-background px-4 text-base";

/** A student turns a coach-issued activation code into their own account and password. */
export function ActivateAccount({ onBack }: { onBack: () => void }) {
  const navigate = useNavigate();
  const check = useServerFn(checkStudentActivationFn);
  const activate = useServerFn(activateStudentFn);
  const [step, setStep] = useState<"details" | "password">("details");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const details = { name: name.trim(), email: email.trim(), code: code.trim() };

    if (step === "password" && password !== confirmPassword) {
      setError("The passwords do not match. Enter the same password twice.");
      return;
    }

    setPending(true);
    try {
      if (step === "details") {
        const result = await check({ data: details });
        if (result.ok) setStep("password");
        else setError("unavailable" in result ? UNAVAILABLE : NO_MATCH);
        return;
      }

      const { result } = await activate({ data: { ...details, password } });
      if (result === "ok") {
        await signInWithEmail(details.email, password);
        await navigate({ to: "/dashboard" });
      } else if (result === "password") {
        setError("Choose a stronger password with at least 8 characters.");
      } else if (result === "invalid") {
        setStep("details");
        setError(NO_MATCH);
      } else setError(UNAVAILABLE);
    } catch (submitError) {
      setError(getAuthErrorMessage(submitError));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {step === "details" ? (
        <>
          <div className="space-y-2">
            <Label htmlFor="activate-name" className="text-sm font-bold">
              Full name
            </Label>
            <Input
              id="activate-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
              maxLength={120}
              required
              placeholder="As your coach wrote it"
              className={inputClass}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="activate-email" className="text-sm font-bold">
              Email address
            </Label>
            <Input
              id="activate-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              required
              placeholder="you@example.com"
              className={inputClass}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="activate-code" className="text-sm font-bold">
              Activation code
            </Label>
            <Input
              id="activate-code"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              autoComplete="one-time-code"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={40}
              required
              placeholder="XXXX-XXXX-XXXX"
              className={`${inputClass} font-mono tracking-[0.08em]`}
            />
          </div>
        </>
      ) : (
        <>
          <p className="rounded-2xl border border-primary/15 bg-surface-tint p-4 text-sm leading-6">
            Your code is confirmed. Choose a password for{" "}
            <strong className="break-all">{email.trim()}</strong>.
          </p>
          <PasswordField
            id="activate-password"
            label="Password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            minLength={8}
          />
          <PasswordField
            id="activate-confirm-password"
            label="Confirm password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
            minLength={8}
          />
        </>
      )}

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
        {step === "details"
          ? pending
            ? "Checking…"
            : "Continue"
          : pending
            ? "Activating…"
            : "Activate account"}
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={onBack}
        className="min-h-14 w-full rounded-xl text-sm font-bold"
      >
        Back to sign in
      </Button>
    </form>
  );
}
