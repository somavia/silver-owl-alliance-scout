import { Layers, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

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
import { getDataErrorMessage } from "@/lib/tournament-rules";
import { deleteDivision, saveDivision, type Division, type EventDetail } from "@/lib/tournaments";

export function DivisionPanel({ detail, isCoach }: { detail: EventDetail; isCoach: boolean }) {
  const eventId = detail.event.id;
  const [editing, setEditing] = useState<Division | "new" | null>(null);
  const [removing, setRemoving] = useState<Division | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const save = useEventMutation(
    eventId,
    () => saveDivision(eventId, editing && editing !== "new" ? editing.id : null, name),
    () => setEditing(null),
  );
  const remove = useEventMutation(
    eventId,
    (id: string) => deleteDivision(id),
    () => setRemoving(null),
  );

  function openForm(target: Division | "new") {
    setName(target === "new" ? "" : target.division_name);
    setError("");
    setEditing(target);
  }

  function handleSave() {
    if (!name.trim()) return setError("Enter the division name.");
    if (name.trim().length > 200) return setError("Keep the division name under 200 characters.");
    setError("");
    save.mutate(undefined, { onError: (e) => setError(getDataErrorMessage(e)) });
  }

  const removingMatches = removing
    ? detail.matches.filter((match) => match.division_id === removing.id).length
    : 0;

  return (
    <section aria-labelledby="divisions-heading">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h2 id="divisions-heading" className="font-display text-xl font-bold tracking-[-0.025em]">
          Divisions
        </h2>
        {isCoach ? (
          <Button type="button" onClick={() => openForm("new")} className={primaryButtonClass}>
            <Plus aria-hidden="true" /> Add division
          </Button>
        ) : null}
      </div>

      {detail.divisions.length === 0 ? (
        <div className="mt-4">
          <EmptyState icon={Layers} title="No divisions yet">
            {isCoach
              ? "Add at least one division. Teams and matches are organised by division."
              : "A coach hasn't added divisions for this event yet."}
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {detail.divisions.map((division) => {
            const teamCount = detail.teams.filter((team) =>
              team.divisionIds.includes(division.id),
            ).length;
            const matchCount = detail.matches.filter(
              (match) => match.division_id === division.id,
            ).length;

            return (
              <li
                key={division.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-card"
              >
                <div className="min-w-0">
                  <p className="truncate font-display text-base font-bold">
                    {division.division_name}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {teamCount} {teamCount === 1 ? "team" : "teams"} · {matchCount}{" "}
                    {matchCount === 1 ? "match" : "matches"}
                  </p>
                </div>
                {isCoach ? (
                  <div className="flex shrink-0 gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openForm(division)}
                      aria-label={`Rename ${division.division_name}`}
                      className="size-12 rounded-xl p-0"
                    >
                      <Pencil aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setError("");
                        setRemoving(division);
                      }}
                      aria-label={`Delete ${division.division_name}`}
                      className="size-12 rounded-xl p-0 text-destructive"
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {editing ? (
        <FormDialog
          open
          onOpenChange={(open) => !open && setEditing(null)}
          title={editing === "new" ? "Add division" : "Rename division"}
          description="Division names must be unique within this event."
          submitLabel={editing === "new" ? "Add division" : "Save changes"}
          pending={save.isPending}
          error={error}
          onSubmit={handleSave}
        >
          <Field label="Division name" htmlFor="division-name">
            <input
              id="division-name"
              className={controlClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={200}
              autoComplete="off"
            />
          </Field>
        </FormDialog>
      ) : null}

      {removing ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setRemoving(null)}
          title={`Delete ${removing.division_name}?`}
          description={
            removingMatches > 0
              ? `This also deletes its ${removingMatches} scheduled ${removingMatches === 1 ? "match" : "matches"}. Teams stay in the event.`
              : "Teams stay in the event; only their link to this division is removed."
          }
          confirmLabel="Delete division"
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
