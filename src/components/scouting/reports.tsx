import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";

import { ChoiceGroup, Pill, Stepper } from "@/components/scouting/ui";
import { controlClass, Field, FormDialog } from "@/components/tournaments/ui";
import { Button } from "@/components/ui/button";
import { useScoutingMutation } from "@/hooks/use-scouting-mutation";
import { deleteReport, reportToValues, saveReport, type Report } from "@/lib/scouting";
import {
  COLOUR_OPTIONS,
  EMPTY_REPORT,
  formatWhen,
  getScoutingErrorMessage,
  MAX_NOTE_LENGTH,
  MAX_PINS,
  MAX_STACK_HEIGHT,
  OUTCOME_OPTIONS,
  PACE_OPTIONS,
  POSITIONING_OPTIONS,
  reportSummary,
  stepCount,
  STRATEGY_OPTIONS,
  type ReportValues,
} from "@/lib/scouting-rules";

export type ReportTarget = {
  workspaceId: string;
  workspaceNumber: string;
  eventId: string;
  divisionId: string;
  matchId: string;
  eventTeamId: string;
  /** For example "Q12 · 1234A". */
  title: string;
  existing: Report | null;
};

export function ReportDialog({ target, onClose }: { target: ReportTarget; onClose: () => void }) {
  const { existing } = target;
  const [values, setValues] = useState<ReportValues>(() =>
    existing ? reportToValues(existing) : EMPTY_REPORT,
  );
  const [error, setError] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const save = useScoutingMutation(
    () =>
      saveReport({
        reportId: existing?.id ?? null,
        workspaceId: target.workspaceId,
        eventId: target.eventId,
        divisionId: target.divisionId,
        matchId: target.matchId,
        eventTeamId: target.eventTeamId,
        values,
      }),
    onClose,
  );
  const remove = useScoutingMutation((reportId: string) => deleteReport(reportId), onClose);

  function set<K extends keyof ReportValues>(key: K, value: ReportValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  return (
    <FormDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`${existing ? "Edit report" : "Scout"} · ${target.title}`}
      description={`Saved to the ${target.workspaceNumber} workspace. Tap an answer to choose it; tap again to clear.`}
      submitLabel="Save report"
      pending={save.isPending}
      error={error}
      onSubmit={() => {
        setError("");
        save.mutate(undefined, { onError: (e) => setError(getScoutingErrorMessage(e)) });
      }}
    >
      <ChoiceGroup
        label="Robot pace"
        options={PACE_OPTIONS}
        value={values.pace}
        onChange={(value) => set("pace", value)}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Stepper
          label="Maximum stack height"
          value={values.maxStackHeight}
          onStep={(delta) =>
            set("maxStackHeight", stepCount(values.maxStackHeight, delta, MAX_STACK_HEIGHT))
          }
        />
        <Stepper
          label="Pins"
          value={values.pins}
          onStep={(delta) => set("pins", stepCount(values.pins, delta, MAX_PINS))}
        />
      </div>
      <ChoiceGroup
        label="Colour observed"
        options={COLOUR_OPTIONS}
        value={values.colour}
        onChange={(value) => set("colour", value)}
      />
      <ChoiceGroup
        label="Strategy"
        options={STRATEGY_OPTIONS}
        value={values.strategy}
        onChange={(value) => set("strategy", value)}
      />
      <ChoiceGroup
        label="Positioning"
        options={POSITIONING_OPTIONS}
        value={values.positioning}
        onChange={(value) => set("positioning", value)}
      />
      <ChoiceGroup
        label="Outcome"
        options={OUTCOME_OPTIONS}
        value={values.outcome}
        onChange={(value) => set("outcome", value)}
      />
      <Field label="Additional observations (optional)" htmlFor="report-notes">
        <textarea
          id="report-notes"
          rows={3}
          maxLength={MAX_NOTE_LENGTH}
          value={values.notes}
          onChange={(e) => set("notes", e.target.value)}
          className={`${controlClass} py-3`}
        />
      </Field>
      {existing ? (
        <Button
          type="button"
          variant="outline"
          disabled={remove.isPending}
          onClick={() => {
            if (!confirmingDelete) return setConfirmingDelete(true);
            setError("");
            remove.mutate(existing.id, { onError: (e) => setError(getScoutingErrorMessage(e)) });
          }}
          className="min-h-12 rounded-xl text-sm font-bold text-destructive"
        >
          <Trash2 aria-hidden="true" />
          {confirmingDelete ? "Tap again to delete this report" : "Delete report"}
        </Button>
      ) : null}
    </FormDialog>
  );
}

export function ReportCard({
  report,
  heading,
  tag,
  onEdit,
}: {
  report: Report;
  heading: string;
  /** Workspace number, shown when a coach looks across all teams. */
  tag?: string | undefined;
  onEdit?: (() => void) | undefined;
}) {
  return (
    <article className="rounded-2xl border border-border bg-card p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h4 className="font-mono text-base font-bold break-words">{heading}</h4>
          <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
            {report.author_name || "Unnamed scout"} · {formatWhen(report.created_at)}
            {report.updated_by ? ` · edited ${formatWhen(report.updated_at)}` : ""}
          </p>
        </div>
        {onEdit ? (
          <Button
            type="button"
            variant="outline"
            onClick={onEdit}
            aria-label={`Edit report ${heading}`}
            className="min-h-12 min-w-12 shrink-0 rounded-xl px-3 font-bold"
          >
            <Pencil aria-hidden="true" /> <span className="hidden sm:inline">Edit</span>
          </Button>
        ) : null}
      </div>
      <ul className="mt-3 flex flex-wrap gap-1.5">
        {tag ? (
          <li>
            <Pill tone="mark">{tag}</Pill>
          </li>
        ) : null}
        {reportSummary(report).map((part) => (
          <li key={part}>
            <Pill>{part}</Pill>
          </li>
        ))}
      </ul>
      {report.notes ? (
        <p className="mt-3 text-sm leading-6 break-words whitespace-pre-wrap">{report.notes}</p>
      ) : null}
    </article>
  );
}
