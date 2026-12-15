import { format, parseISO } from "date-fns";
import { Info, MailQuestion } from "lucide-react";
import { useState } from "react";

import { TeamToggles } from "@/components/scouts/team-toggles";
import {
  ConfirmDialog,
  controlClass,
  ErrorNote,
  Field,
  FormDialog,
} from "@/components/tournaments/ui";
import { Button } from "@/components/ui/button";
import { useRosterMutation } from "@/hooks/use-roster-mutation";
import {
  getInvitationErrorMessage,
  INVITATION_STATUS_LABELS,
  isOpenInvitation,
  toggleId,
  type InvitationStatus,
} from "@/lib/invitation-rules";
import {
  setInvitationStatus,
  updateInvitation,
  type ScoutInvitation,
} from "@/lib/scout-invitations";
import type { SilverOwlTeam } from "@/lib/scout-management";
import { cn } from "@/lib/utils";

const actionButtonClass = "min-h-12 rounded-xl px-4 text-sm font-bold";
const badgeClass =
  "inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.12em] uppercase";

const statusClasses: Record<InvitationStatus, string> = {
  pending: "border-primary/20 bg-secondary text-secondary-foreground",
  accepted: "border-transparent bg-accent text-accent-foreground",
  expired: "border-border bg-muted text-muted-foreground",
  cancelled: "border-border bg-muted text-muted-foreground",
  failed: "border-destructive/30 bg-destructive/5 text-destructive",
};

type Filter = "open" | "accepted" | "closed";

function filterOf(status: InvitationStatus): Filter {
  if (isOpenInvitation(status)) return "open";
  return status === "accepted" ? "accepted" : "closed";
}

function day(value: string) {
  return format(parseISO(value), "d MMM yyyy");
}

export function InvitationList({
  invitations,
  teams,
}: {
  invitations: ScoutInvitation[];
  teams: SilverOwlTeam[];
}) {
  const [filter, setFilter] = useState<Filter>("open");
  const [editing, setEditing] = useState<ScoutInvitation | null>(null);
  const [form, setForm] = useState<{ name: string; teamIds: string[] }>({ name: "", teamIds: [] });
  const [formError, setFormError] = useState("");
  const [cancelling, setCancelling] = useState<ScoutInvitation | null>(null);
  const [actionError, setActionError] = useState("");

  const save = useRosterMutation(updateInvitation);
  const setStatus = useRosterMutation(setInvitationStatus);

  const counts: Record<Filter, number> = { open: 0, accepted: 0, closed: 0 };
  for (const invitation of invitations) counts[filterOf(invitation.status)] += 1;
  const visible = invitations.filter((invitation) => filterOf(invitation.status) === filter);

  function openEdit(invitation: ScoutInvitation) {
    setForm({ name: invitation.displayName, teamIds: invitation.teamIds });
    setFormError("");
    setEditing(invitation);
  }

  function handleSave() {
    if (!editing) return;
    if (!form.name.trim()) return setFormError("Enter the student's name.");
    if (form.teamIds.length === 0) return setFormError("Choose at least one team.");
    setFormError("");
    save.mutate(
      { invitationId: editing.id, displayName: form.name, teamIds: form.teamIds },
      {
        onSuccess: () => setEditing(null),
        onError: (error) => setFormError(getInvitationErrorMessage(error)),
      },
    );
  }

  return (
    <section aria-labelledby="invitations-heading">
      <h2 id="invitations-heading" className="font-display text-xl font-bold tracking-[-0.025em]">
        Invitations{" "}
        <span className="font-mono text-sm font-medium text-muted-foreground">
          {invitations.length}
        </span>
      </h2>

      {invitations.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-border p-4 text-sm leading-6 text-muted-foreground">
          No students have been invited yet. Use Add students to invite your roster.
        </p>
      ) : (
        <>
          <p className="mt-3 grid max-w-2xl grid-cols-[auto_minmax(0,1fr)] gap-2 text-sm leading-6 text-muted-foreground">
            <Info className="mt-0.5 size-5 text-primary" aria-hidden="true" />
            <span>
              Invitation emails are not sent yet. Each student joins by creating an account with
              their invited email address; their teams switch on once they confirm it.
            </span>
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2" role="group" aria-label="Filter invitations">
            {(
              [
                ["open", "Waiting"],
                ["accepted", "Joined"],
                ["closed", "Closed"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={cn(
                  "min-h-12 rounded-xl border px-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                  filter === value
                    ? "border-primary bg-secondary text-primary"
                    : "border-input bg-card text-foreground",
                )}
              >
                {label} {counts[value]}
              </button>
            ))}
          </div>

          <div className="mt-3">
            <ErrorNote message={actionError} />
          </div>

          {visible.length === 0 ? (
            <p className="mt-6 text-center text-sm text-muted-foreground">
              {filter === "open"
                ? "No students are waiting to join."
                : filter === "accepted"
                  ? "No invited student has joined yet."
                  : "No cancelled or expired invitations."}
            </p>
          ) : (
            <ul className="mt-3 grid gap-2.5 md:grid-cols-2">
              {visible.map((invitation) => {
                const open = isOpenInvitation(invitation.status);
                return (
                  <li
                    key={invitation.id}
                    className="grid content-start gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-card"
                  >
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">{invitation.displayName}</p>
                        <p className="truncate text-xs text-muted-foreground">{invitation.email}</p>
                      </div>
                      <span className={cn(badgeClass, statusClasses[invitation.status])}>
                        {INVITATION_STATUS_LABELS[invitation.status]}
                      </span>
                    </div>
                    <p className="flex flex-wrap gap-1.5">
                      {teams
                        .filter((team) => invitation.teamIds.includes(team.id))
                        .map((team) => (
                          <span
                            key={team.id}
                            className={cn(
                              badgeClass,
                              "border-primary/20 bg-secondary text-secondary-foreground",
                            )}
                          >
                            {team.team_number}
                          </span>
                        ))}
                    </p>
                    <p className="text-xs leading-5 text-muted-foreground">
                      {invitation.status === "accepted" && invitation.acceptedAt
                        ? `Joined ${day(invitation.acceptedAt)}`
                        : open
                          ? `Invited ${day(invitation.createdAt)} · expires ${day(invitation.expiresAt)}`
                          : `Invited ${day(invitation.createdAt)}`}
                    </p>
                    {invitation.status === "accepted" ? null : (
                      <div className="flex flex-wrap gap-2">
                        {open ? (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              aria-label={`Edit invitation for ${invitation.displayName}`}
                              onClick={() => openEdit(invitation)}
                              className={actionButtonClass}
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              aria-label={`Cancel invitation for ${invitation.displayName}`}
                              onClick={() => {
                                setActionError("");
                                setCancelling(invitation);
                              }}
                              className={cn(actionButtonClass, "text-destructive")}
                            >
                              Cancel invitation
                            </Button>
                          </>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            disabled={setStatus.isPending}
                            aria-label={`Reopen invitation for ${invitation.displayName}`}
                            onClick={() => {
                              setActionError("");
                              setStatus.mutate(
                                { invitationId: invitation.id, status: "pending" },
                                {
                                  onSuccess: () => setFilter("open"),
                                  onError: (error) =>
                                    setActionError(getInvitationErrorMessage(error)),
                                },
                              );
                            }}
                            className={actionButtonClass}
                          >
                            <MailQuestion aria-hidden="true" /> Reopen
                          </Button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {editing ? (
        <FormDialog
          open
          onOpenChange={(open) => !open && setEditing(null)}
          title="Edit invitation"
          description={`${editing.email} — the email cannot be changed. To use another address, cancel this invitation and add the student again.`}
          submitLabel="Save changes"
          pending={save.isPending}
          error={formError}
          onSubmit={handleSave}
        >
          <Field label="Student name" htmlFor="invitation-name">
            <input
              id="invitation-name"
              className={controlClass}
              value={form.name}
              maxLength={120}
              autoComplete="off"
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </Field>
          <div>
            <p className="mb-1.5 text-sm font-bold">Teams</p>
            <TeamToggles
              teams={teams}
              selected={form.teamIds}
              label="Invitation teams"
              onToggle={(teamId) => setForm({ ...form, teamIds: toggleId(form.teamIds, teamId) })}
            />
          </div>
        </FormDialog>
      ) : null}

      {cancelling ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setCancelling(null)}
          title={`Cancel the invitation for ${cancelling.displayName}?`}
          description="They will not be added to any team when they create their account. You can reopen the invitation later."
          confirmLabel="Cancel invitation"
          pending={setStatus.isPending}
          error={actionError}
          onConfirm={() =>
            setStatus.mutate(
              { invitationId: cancelling.id, status: "cancelled" },
              {
                onSuccess: () => setCancelling(null),
                onError: (error) => setActionError(getInvitationErrorMessage(error)),
              },
            )
          }
        />
      ) : null}
    </section>
  );
}
