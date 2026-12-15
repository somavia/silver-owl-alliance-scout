import { ListOrdered, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

import { TeamPicker } from "@/components/tournaments/team-picker";
import {
  ConfirmDialog,
  controlClass,
  EmptyState,
  Field,
  FormDialog,
  primaryButtonClass,
} from "@/components/tournaments/ui";
import { Button } from "@/components/ui/button";
import { useEventMutation } from "@/hooks/use-event-mutation";
import {
  formatMatchTime,
  fromDateTimeLocal,
  getDataErrorMessage,
  toDateTimeLocal,
  validateAlliances,
} from "@/lib/tournament-rules";
import {
  deleteMatch,
  saveMatch,
  type EventDetail,
  type QualificationMatch,
} from "@/lib/tournaments";
import { cn } from "@/lib/utils";

type MatchForm = {
  divisionId: string;
  matchNumber: string;
  scheduledAt: string;
  fieldName: string;
  red: string[];
  blue: string[];
};

export function MatchPanel({ detail, isCoach }: { detail: EventDetail; isCoach: boolean }) {
  const eventId = detail.event.id;
  const firstDivisionId = detail.divisions[0]?.id ?? "";
  const [divisionFilter, setDivisionFilter] = useState(
    detail.divisions.length > 1 ? firstDivisionId : "all",
  );
  const [editing, setEditing] = useState<QualificationMatch | "new" | null>(null);
  const [removing, setRemoving] = useState<QualificationMatch | null>(null);
  const [form, setForm] = useState<MatchForm>({
    divisionId: "",
    matchNumber: "",
    scheduledAt: "",
    fieldName: "",
    red: [],
    blue: [],
  });
  const [error, setError] = useState("");

  const save = useEventMutation(
    eventId,
    () =>
      saveMatch({
        eventId,
        matchId: editing && editing !== "new" ? editing.id : null,
        divisionId: form.divisionId,
        matchNumber: Number.parseInt(form.matchNumber, 10),
        scheduledAt: fromDateTimeLocal(form.scheduledAt),
        fieldName: form.fieldName,
        red: form.red,
        blue: form.blue,
      }),
    () => setEditing(null),
  );
  const remove = useEventMutation(
    eventId,
    (id: string) => deleteMatch(id),
    () => setRemoving(null),
  );

  const teamNumbers = useMemo(
    () => new Map(detail.teams.map((team) => [team.id, team.vex_team_number])),
    [detail.teams],
  );
  const divisionNames = useMemo(
    () => new Map(detail.divisions.map((division) => [division.id, division.division_name])),
    [detail.divisions],
  );

  const activeFilter =
    divisionFilter !== "all" && !divisionNames.has(divisionFilter) ? "all" : divisionFilter;
  const visibleMatches = detail.matches.filter(
    (match) => activeFilter === "all" || match.division_id === activeFilter,
  );

  function nextMatchNumber(divisionId: string) {
    const numbers = detail.matches
      .filter((match) => match.division_id === divisionId)
      .map((match) => match.match_number);
    return String(Math.max(0, ...numbers) + 1);
  }

  function openForm(target: QualificationMatch | "new") {
    if (target === "new") {
      const divisionId = activeFilter === "all" ? firstDivisionId : activeFilter;
      setForm({
        divisionId,
        matchNumber: nextMatchNumber(divisionId),
        scheduledAt: "",
        fieldName: "",
        red: [],
        blue: [],
      });
    } else {
      setForm({
        divisionId: target.division_id,
        matchNumber: String(target.match_number),
        scheduledAt: toDateTimeLocal(target.scheduled_at),
        fieldName: target.field_name ?? "",
        red: target.red,
        blue: target.blue,
      });
    }
    setError("");
    setEditing(target);
  }

  function handleSave() {
    const matchNumber = Number.parseInt(form.matchNumber, 10);
    if (!form.divisionId) return setError("Choose the division.");
    if (!Number.isInteger(matchNumber) || matchNumber < 1 || matchNumber > 9999) {
      return setError("Enter a match number between 1 and 9999.");
    }
    const problem = validateAlliances(form.red, form.blue);
    if (problem) return setError(problem);
    setError("");
    save.mutate(undefined, { onError: (e) => setError(getDataErrorMessage(e)) });
  }

  const missing =
    detail.divisions.length === 0
      ? "Add a division first. Matches are scheduled within a division."
      : detail.teams.length < 2
        ? "Add at least two teams first. Alliances are chosen from this event's teams."
        : "";

  return (
    <section aria-labelledby="matches-heading">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h2 id="matches-heading" className="font-display text-xl font-bold tracking-[-0.025em]">
          Qualification matches{" "}
          <span className="font-mono text-sm font-medium text-muted-foreground">
            {detail.matches.length}
          </span>
        </h2>
        {isCoach && !missing ? (
          <Button type="button" onClick={() => openForm("new")} className={primaryButtonClass}>
            <Plus aria-hidden="true" /> Add match
          </Button>
        ) : null}
      </div>

      {detail.divisions.length > 1 ? (
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by division">
          {[{ id: "all", division_name: "All" }, ...detail.divisions].map((division) => (
            <button
              key={division.id}
              type="button"
              aria-pressed={activeFilter === division.id}
              onClick={() => setDivisionFilter(division.id)}
              className={cn(
                "min-h-12 max-w-full truncate rounded-xl border px-4 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                activeFilter === division.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-card text-foreground",
              )}
            >
              {division.division_name}
            </button>
          ))}
        </div>
      ) : null}

      {visibleMatches.length === 0 ? (
        <div className="mt-4">
          <EmptyState icon={ListOrdered} title="No matches scheduled">
            {isCoach
              ? missing || "Add qualification matches as the schedule is published or changes."
              : "A coach hasn't entered the qualification schedule yet."}
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visibleMatches.map((match) => (
            <li key={match.id} className="rounded-2xl border border-border bg-card p-4 shadow-card">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <p className="font-display text-lg font-bold tracking-[-0.02em]">
                    Q{match.match_number}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {formatMatchTime(match.scheduled_at)}
                    {match.field_name ? ` · ${match.field_name}` : ""}
                  </p>
                  {detail.divisions.length > 1 ? (
                    <p className="truncate text-xs text-muted-foreground">
                      {divisionNames.get(match.division_id) ?? ""}
                    </p>
                  ) : null}
                </div>
                {isCoach ? (
                  <div className="flex shrink-0 gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openForm(match)}
                      aria-label={`Edit match ${match.match_number}`}
                      className="size-12 rounded-xl p-0"
                    >
                      <Pencil aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setError("");
                        setRemoving(match);
                      }}
                      aria-label={`Delete match ${match.match_number}`}
                      className="size-12 rounded-xl p-0 text-destructive"
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                ) : null}
              </div>
              <dl className="mt-3 grid gap-2">
                {(["red", "blue"] as const).map((alliance) => (
                  <div
                    key={alliance}
                    className={cn(
                      "grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-2 rounded-xl border px-3 py-2",
                      alliance === "red"
                        ? "border-alliance-red/35 bg-alliance-red-soft"
                        : "border-alliance-blue/35 bg-alliance-blue-soft",
                    )}
                  >
                    <dt className="font-mono text-[10px] font-semibold tracking-[0.12em] uppercase">
                      {alliance}
                    </dt>
                    <dd className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-sm font-semibold">
                      {match[alliance].map((teamId) => (
                        <span key={teamId}>{teamNumbers.get(teamId) ?? "Unknown"}</span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      )}

      {editing ? (
        <FormDialog
          open
          onOpenChange={(open) => !open && setEditing(null)}
          title={editing === "new" ? "Add match" : `Edit match Q${editing.match_number}`}
          description="Pick each alliance from this event's teams. One to three teams per alliance."
          submitLabel={editing === "new" ? "Add match" : "Save changes"}
          pending={save.isPending}
          error={error}
          onSubmit={handleSave}
        >
          <div className="grid grid-cols-2 gap-4">
            <Field label="Match number" htmlFor="match-number">
              <input
                id="match-number"
                type="number"
                inputMode="numeric"
                min={1}
                max={9999}
                className={cn(controlClass, "font-mono")}
                value={form.matchNumber}
                onChange={(e) => setForm({ ...form, matchNumber: e.target.value })}
              />
            </Field>
            <Field label="Division" htmlFor="match-division">
              <select
                id="match-division"
                className={controlClass}
                value={form.divisionId}
                onChange={(e) =>
                  setForm({
                    ...form,
                    divisionId: e.target.value,
                    matchNumber:
                      editing === "new" ? nextMatchNumber(e.target.value) : form.matchNumber,
                  })
                }
              >
                {detail.divisions.map((division) => (
                  <option key={division.id} value={division.id}>
                    {division.division_name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Scheduled time" htmlFor="match-time" hint="Optional.">
              <input
                id="match-time"
                type="datetime-local"
                className={controlClass}
                value={form.scheduledAt}
                onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
              />
            </Field>
            <Field label="Field" htmlFor="match-field" hint="Optional.">
              <input
                id="match-field"
                className={controlClass}
                value={form.fieldName}
                onChange={(e) => setForm({ ...form, fieldName: e.target.value })}
                maxLength={80}
                autoComplete="off"
              />
            </Field>
          </div>
          <TeamPicker
            alliance="red"
            teams={detail.teams}
            selected={form.red}
            unavailable={form.blue}
            onChange={(red) => setForm({ ...form, red })}
          />
          <TeamPicker
            alliance="blue"
            teams={detail.teams}
            selected={form.blue}
            unavailable={form.red}
            onChange={(blue) => setForm({ ...form, blue })}
          />
        </FormDialog>
      ) : null}

      {removing ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setRemoving(null)}
          title={`Delete match Q${removing.match_number}?`}
          description="The match and its alliance line-up will be removed from the schedule."
          confirmLabel="Delete match"
          pending={remove.isPending}
          error={error}
          onConfirm={() =>
            remove.mutate(removing.id, { onError: (e) => setError(getDataErrorMessage(e)) })
          }
        />
      ) : null}
    </section>
  );
}
