import { CheckCircle2, CloudDownload, LoaderCircle, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { useState } from "react";

import { controlClass, ErrorNote, Field, primaryButtonClass } from "@/components/tournaments/ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useVexSync, type VexSyncSummary } from "@/hooks/use-vex-sync";
import type { EventRow } from "@/lib/tournaments";
import { cn } from "@/lib/utils";

function describe(summary: VexSyncSummary) {
  const skipped =
    summary.skippedTeams > 0
      ? ` ${summary.skippedTeams} team${summary.skippedTeams === 1 ? " was" : "s were"} skipped because the number isn't digits followed by letters.`
      : "";
  return `${summary.teamCount} teams, ${summary.divisionCount} division${summary.divisionCount === 1 ? "" : "s"} and ${summary.matchCount} qualification matches are up to date.${skipped}`;
}

export function VexImportDialog({
  onOpenChange,
  onImported,
}: {
  onOpenChange: (open: boolean) => void;
  onImported: (eventId: string) => void;
}) {
  const sync = useVexSync();
  const [sku, setSku] = useState("");
  const [formError, setFormError] = useState("");

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = sku.trim().toUpperCase();
    if (!/^[A-Z0-9-]{4,40}$/.test(code)) {
      return setFormError("Enter the official event code, for example RE-V5RC-26-1234.");
    }
    setFormError("");
    sync.mutate({ sku: code }, { onSuccess: (summary) => onImported(summary.eventId) });
  }

  return (
    <Dialog open onOpenChange={(open) => (sync.isPending ? undefined : onOpenChange(open))}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-3xl border-border bg-card p-5 sm:p-7">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="font-display text-xl font-bold tracking-[-0.025em]">
            Import from VEX Events
          </DialogTitle>
          <DialogDescription className="text-sm leading-6">
            Brings in the official event, divisions, teams and any published qualification matches
            from events.vex.com.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4" noValidate>
          <Field
            label="Official event code"
            htmlFor="vex-sku"
            hint="Shown on the event's page on events.vex.com."
          >
            <input
              id="vex-sku"
              className={cn(controlClass, "font-mono uppercase")}
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="RE-V5RC-26-1234"
              maxLength={40}
              autoCapitalize="characters"
              autoComplete="off"
              disabled={sync.isPending}
            />
          </Field>
          {sync.isPending ? (
            <p role="status" className="text-sm leading-6 text-muted-foreground">
              {sync.progress}
            </p>
          ) : null}
          <ErrorNote message={formError || sync.errorMessage} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              disabled={sync.isPending}
              onClick={() => onOpenChange(false)}
              className={primaryButtonClass}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={sync.isPending} className={primaryButtonClass}>
              {sync.isPending ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <CloudDownload aria-hidden="true" />
              )}
              {sync.isPending ? "Importing…" : "Import event"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function VexSyncPanel({ event, isCoach }: { event: EventRow; isCoach: boolean }) {
  const sync = useVexSync();
  const lastSynced = event.last_synced_at
    ? format(new Date(event.last_synced_at), "MMM d, yyyy 'at' h:mm a")
    : null;

  return (
    <div className="self-start rounded-3xl border border-primary/15 bg-surface-tint p-5 sm:p-7">
      <h2 className="font-display text-xl font-bold tracking-[-0.025em]">
        Official VEX Events data
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {lastSynced
          ? `Last synced ${lastSynced}.`
          : event.vex_event_id
            ? "This event has not been synced with events.vex.com yet."
            : "This event was added by hand and isn't linked to events.vex.com."}
      </p>
      {isCoach ? (
        event.vex_event_id ? (
          <>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Syncing updates official teams and matches with the same number. Teams and matches
              added by hand are kept.
            </p>
            <Button
              type="button"
              disabled={sync.isPending}
              onClick={() => sync.mutate({ eventId: event.id })}
              className={cn(primaryButtonClass, "mt-4 w-full sm:w-auto")}
            >
              {sync.isPending ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw aria-hidden="true" />
              )}
              {sync.isPending ? "Syncing…" : "Sync with VEX Events"}
            </Button>
          </>
        ) : (
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            To sync it, add the official VEX event ID under Edit event.
          </p>
        )
      ) : null}
      {sync.isPending ? (
        <p role="status" className="mt-3 text-sm leading-6 text-muted-foreground">
          {sync.progress}
        </p>
      ) : null}
      {sync.errorMessage ? (
        <div className="mt-3">
          <ErrorNote message={sync.errorMessage} />
        </div>
      ) : null}
      {sync.isSuccess ? (
        <p
          role="status"
          className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-2 text-sm leading-6 font-semibold text-primary"
        >
          <CheckCircle2 className="mt-0.5 size-5" aria-hidden="true" />
          {describe(sync.data)}
        </p>
      ) : null}
    </div>
  );
}
