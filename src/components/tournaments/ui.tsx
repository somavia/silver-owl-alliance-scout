import { CircleAlert, LoaderCircle, type LucideIcon } from "lucide-react";
import type { FormEvent, ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EVENT_STATUS_LABELS, type EventStatus } from "@/lib/tournament-rules";
import { cn } from "@/lib/utils";

export const controlClass =
  "block min-h-12 w-full rounded-xl border border-input bg-card px-3.5 text-base text-foreground shadow-xs transition-colors placeholder:text-muted-foreground/70 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:opacity-60";

export const primaryButtonClass = "min-h-12 rounded-xl px-5 text-sm font-bold";

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-bold">
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3.5 text-sm leading-6 text-destructive"
    >
      <CircleAlert className="mt-0.5 size-5" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}

export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  pending,
  error,
  onSubmit,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  submitLabel: string;
  pending: boolean;
  error: string;
  onSubmit: () => void;
  children: ReactNode;
}) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-3xl border-border bg-card p-5 sm:p-7">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="font-display text-xl font-bold tracking-[-0.025em]">
            {title}
          </DialogTitle>
          <DialogDescription className="text-sm leading-6">{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4" noValidate>
          {children}
          <ErrorNote message={error} />
          <div className="grid gap-2 pt-1 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className={cn(primaryButtonClass, "sm:order-1")}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={pending}
              className={cn(primaryButtonClass, "sm:order-2")}
            >
              {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
              {pending ? "Saving…" : submitLabel}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  pending,
  error,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  pending: boolean;
  error: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="w-[calc(100%-1.5rem)] max-w-md rounded-3xl border-border bg-card p-5 sm:p-7">
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle className="font-display text-xl font-bold tracking-[-0.025em]">
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-sm leading-6">
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ErrorNote message={error} />
        <AlertDialogFooter className="grid gap-2 sm:grid-cols-2 sm:space-x-0">
          <AlertDialogCancel className={cn(primaryButtonClass, "mt-0")}>Cancel</AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={onConfirm}
            className={primaryButtonClass}
          >
            {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
            {pending ? "Working…" : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-border bg-card/60 p-6 text-center sm:p-9">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-secondary text-primary">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <h3 className="mt-4 font-display text-lg font-bold tracking-[-0.02em]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">{children}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

const statusClasses: Record<EventStatus, string> = {
  active: "border-transparent bg-accent text-accent-foreground",
  upcoming: "border-primary/20 bg-secondary text-secondary-foreground",
  completed: "border-border bg-muted text-muted-foreground",
  cancelled: "border-destructive/30 bg-destructive/5 text-destructive",
};

export function StatusBadge({ status, archived }: { status: EventStatus; archived?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={cn(
          "inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.12em] uppercase",
          statusClasses[status],
        )}
      >
        {EVENT_STATUS_LABELS[status]}
      </span>
      {archived ? (
        <span className="inline-flex items-center rounded-full border border-border bg-card px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
          Archived
        </span>
      ) : null}
    </span>
  );
}
