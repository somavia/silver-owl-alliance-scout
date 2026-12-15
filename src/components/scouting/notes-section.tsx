import { NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { ChoiceGroup, Pill, ToggleButton } from "@/components/scouting/ui";
import { controlClass, Field, FormDialog, primaryButtonClass } from "@/components/tournaments/ui";
import { Button } from "@/components/ui/button";
import { useScoutingMutation } from "@/hooks/use-scouting-mutation";
import { deleteNote, saveNote, type Note } from "@/lib/scouting";
import {
  formatWhen,
  getScoutingErrorMessage,
  MAX_NOTE_LENGTH,
  NOTE_CATEGORIES,
  optionLabel,
} from "@/lib/scouting-rules";

export function NoteCard({
  note,
  tag,
  onEdit,
}: {
  note: Note;
  tag?: string | undefined;
  onEdit?: (() => void) | undefined;
}) {
  return (
    <article className="rounded-2xl border border-border bg-card p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="flex min-w-0 flex-wrap gap-1.5">
          <Pill>{optionLabel(NOTE_CATEGORIES, note.category) ?? note.category}</Pill>
          {tag ? <Pill tone="mark">{tag}</Pill> : null}
        </div>
        {onEdit ? (
          <Button
            type="button"
            variant="outline"
            onClick={onEdit}
            aria-label="Edit note"
            className="min-h-12 min-w-12 shrink-0 rounded-xl px-3 font-bold"
          >
            <Pencil aria-hidden="true" />
          </Button>
        ) : null}
      </div>
      <p className="mt-3 text-sm leading-6 break-words whitespace-pre-wrap">{note.body}</p>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">
        {note.author_name || "Unnamed scout"} · {formatWhen(note.created_at)}
        {note.updated_by ? ` · edited ${formatWhen(note.updated_at)}` : ""}
      </p>
    </article>
  );
}

/** Written notes about one team at one event, shared by everyone in the workspace. */
export function NotesSection({
  notes,
  workspaceId,
  workspaceNumber,
  eventId,
  eventTeamId,
  tagFor,
}: {
  notes: Note[];
  /** The workspace new notes are saved to; null while a coach looks across all teams. */
  workspaceId: string | null;
  workspaceNumber: string;
  eventId: string;
  eventTeamId: string;
  tagFor: (note: Note) => string | undefined;
}) {
  const [filter, setFilter] = useState<string | null>(null);
  const [editing, setEditing] = useState<Note | "new" | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const close = () => setEditing(null);

  const save = useScoutingMutation(
    () =>
      saveNote({
        noteId: editing && editing !== "new" ? editing.id : null,
        workspaceId:
          editing && editing !== "new" ? editing.silver_owl_team_id : (workspaceId ?? ""),
        eventId,
        eventTeamId,
        category: category ?? "",
        body,
      }),
    close,
  );
  const remove = useScoutingMutation((noteId: string) => deleteNote(noteId), close);

  function open(note: Note | "new") {
    setEditing(note);
    setCategory(note === "new" ? filter : note.category);
    setBody(note === "new" ? "" : note.body);
    setError("");
    setConfirmingDelete(false);
  }

  const visible = notes.filter((note) => !filter || note.category === filter);

  return (
    <section aria-labelledby="notes-heading">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h3 id="notes-heading" className="font-display text-lg font-bold tracking-[-0.02em]">
          Written notes <span className="font-mono text-sm font-medium">{notes.length}</span>
        </h3>
        {workspaceId ? (
          <Button type="button" onClick={() => open("new")} className={primaryButtonClass}>
            <Plus aria-hidden="true" /> Add note
          </Button>
        ) : null}
      </div>
      <div role="group" aria-label="Note category" className="mt-3 flex flex-wrap gap-2">
        {NOTE_CATEGORIES.map(([value, label]) => (
          <ToggleButton
            key={value}
            on={filter === value}
            onClick={() => setFilter(filter === value ? null : value)}
          >
            {label}
          </ToggleButton>
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 text-sm leading-6 text-muted-foreground">
          <NotebookPen className="size-4" aria-hidden="true" />
          {notes.length === 0 ? "No notes yet for this team." : "No notes in this category."}
        </p>
      ) : (
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {visible.map((note) => (
            <NoteCard key={note.id} note={note} tag={tagFor(note)} onEdit={() => open(note)} />
          ))}
        </div>
      )}

      {editing ? (
        <FormDialog
          open
          onOpenChange={(isOpen) => {
            if (!isOpen) close();
          }}
          title={editing === "new" ? "Add note" : "Edit note"}
          description={
            editing === "new"
              ? `Shared with everyone scouting for ${workspaceNumber}.`
              : "Everyone in this workspace sees the change."
          }
          submitLabel="Save note"
          pending={save.isPending}
          error={error}
          onSubmit={() => {
            if (!category) return setError("Choose a category.");
            if (!body.trim()) return setError("Write the note first.");
            setError("");
            save.mutate(undefined, { onError: (e) => setError(getScoutingErrorMessage(e)) });
          }}
        >
          <ChoiceGroup
            label="Category"
            options={NOTE_CATEGORIES}
            value={category}
            onChange={setCategory}
          />
          <Field label="Note" htmlFor="note-body">
            <textarea
              id="note-body"
              rows={5}
              maxLength={MAX_NOTE_LENGTH}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className={`${controlClass} py-3`}
            />
          </Field>
          {editing !== "new" ? (
            <Button
              type="button"
              variant="outline"
              disabled={remove.isPending}
              onClick={() => {
                if (!confirmingDelete) return setConfirmingDelete(true);
                setError("");
                remove.mutate(editing.id, { onError: (e) => setError(getScoutingErrorMessage(e)) });
              }}
              className="min-h-12 rounded-xl text-sm font-bold text-destructive"
            >
              <Trash2 aria-hidden="true" />
              {confirmingDelete ? "Tap again to delete this note" : "Delete note"}
            </Button>
          ) : null}
        </FormDialog>
      ) : null}
    </section>
  );
}
