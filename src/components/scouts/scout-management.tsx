import { useSuspenseQuery } from "@tanstack/react-query";
import { Pencil, Plus, Search, UserPlus, Users, UsersRound } from "lucide-react";
import { useMemo, useState } from "react";

import { InvitationList } from "@/components/scouts/invitation-list";
import { StudentOnboardingDialog } from "@/components/scouts/student-onboarding";
import {
  controlClass,
  EmptyState,
  ErrorNote,
  Field,
  FormDialog,
  primaryButtonClass,
} from "@/components/tournaments/ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useRosterMutation } from "@/hooks/use-roster-mutation";
import { isOpenInvitation } from "@/lib/invitation-rules";
import { scoutInvitationsQueryOptions } from "@/lib/scout-invitations";
import {
  assignScout,
  removeAssignment,
  saveSilverOwlTeam,
  scoutRosterQueryOptions,
  setAssignmentStatus,
  type SilverOwlTeam,
} from "@/lib/scout-management";
import {
  isUnassigned,
  scoutLabel,
  splitTeamRoster,
  validateSilverOwlTeam,
  type ScoutAccount,
} from "@/lib/scout-rules";
import { getDataErrorMessage } from "@/lib/tournament-rules";
import { cn } from "@/lib/utils";

const actionButtonClass = "min-h-12 rounded-xl px-4 text-sm font-bold";
const dialogClass =
  "max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-3xl border-border bg-card p-5 sm:p-7";
const badgeClass =
  "inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-[0.12em] uppercase";

type TeamForm = { number: string; name: string; active: boolean };

export function ScoutManagement({
  selectedTeamId,
  onSelectTeam,
}: {
  selectedTeamId: string | undefined;
  onSelectTeam: (teamId: string) => void;
}) {
  const { data: roster } = useSuspenseQuery(scoutRosterQueryOptions);
  const { teams, scouts } = roster;
  const { data: invitations } = useSuspenseQuery(scoutInvitationsQueryOptions);
  const waiting = invitations.filter((invitation) => isOpenInvitation(invitation.status)).length;
  const [onboarding, setOnboarding] = useState(false);

  const [actionError, setActionError] = useState("");
  const [editingTeam, setEditingTeam] = useState<SilverOwlTeam | "new" | null>(null);
  const [teamForm, setTeamForm] = useState<TeamForm>({ number: "", name: "", active: true });
  const [formError, setFormError] = useState("");
  const [adding, setAdding] = useState(false);
  const [managingId, setManagingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);

  const team = teams.find((item) => item.id === selectedTeamId) ?? teams[0];
  const teamRoster = useMemo(
    () => (team ? splitTeamRoster(scouts, team.id) : { active: [], inactive: [], available: [] }),
    [scouts, team],
  );
  const activeTeamIds = useMemo(
    () => new Set(teams.filter((item) => item.active).map((item) => item.id)),
    [teams],
  );
  const unassigned = useMemo(
    () => scouts.filter((scout) => isUnassigned(scout, activeTeamIds)),
    [scouts, activeTeamIds],
  );
  const visibleScouts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (onlyUnassigned ? unassigned : scouts).filter(
      (scout) =>
        !term ||
        scout.displayName.toLowerCase().includes(term) ||
        scout.email.toLowerCase().includes(term),
    );
  }, [onlyUnassigned, scouts, search, unassigned]);
  const managing = scouts.find((scout) => scout.id === managingId) ?? null;

  const onError = (error: unknown) => setActionError(getDataErrorMessage(error));
  const saveTeam = useRosterMutation(saveSilverOwlTeam);
  const assign = useRosterMutation(assignScout);
  const setStatus = useRosterMutation(setAssignmentStatus);
  const remove = useRosterMutation(removeAssignment);
  const busy = assign.isPending || setStatus.isPending || remove.isPending;

  function run(action: () => void) {
    setActionError("");
    action();
  }

  function openTeamForm(target: SilverOwlTeam | "new") {
    setTeamForm(
      target === "new"
        ? { number: "", name: "", active: true }
        : { number: target.team_number, name: target.team_name, active: target.active },
    );
    setFormError("");
    setEditingTeam(target);
  }

  function handleSaveTeam() {
    const problem = validateSilverOwlTeam(teamForm.number, teamForm.name);
    if (problem) return setFormError(problem);
    setFormError("");
    saveTeam.mutate(
      {
        teamId: editingTeam && editingTeam !== "new" ? editingTeam.id : null,
        teamNumber: teamForm.number,
        teamName: teamForm.name,
        active: teamForm.active,
      },
      {
        onSuccess: (teamId) => {
          setEditingTeam(null);
          if (typeof teamId === "string") onSelectTeam(teamId);
        },
        onError: (error) => setFormError(getDataErrorMessage(error)),
      },
    );
  }

  function assignmentButtons(scout: ScoutAccount, target: SilverOwlTeam) {
    const assignment = scout.assignments.find((item) => item.teamId === target.id);
    const who = `${scoutLabel(scout)} ${assignment ? "from" : "to"} ${target.team_number}`;

    if (!assignment) {
      return (
        <Button
          type="button"
          disabled={busy}
          aria-label={`Assign ${who}`}
          onClick={() =>
            run(() => assign.mutate({ profileId: scout.id, teamId: target.id }, { onError }))
          }
          className={actionButtonClass}
        >
          <UserPlus aria-hidden="true" /> Assign
        </Button>
      );
    }

    const { membershipId, status } = assignment;
    return (
      <>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          aria-label={
            status === "active"
              ? `Deactivate ${scoutLabel(scout)} on ${target.team_number}`
              : `Reactivate ${scoutLabel(scout)} on ${target.team_number}`
          }
          onClick={() =>
            run(() =>
              setStatus.mutate(
                { membershipId, status: status === "active" ? "inactive" : "active" },
                { onError },
              ),
            )
          }
          className={actionButtonClass}
        >
          {status === "active" ? "Deactivate" : "Reactivate"}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          aria-label={`Remove ${who}`}
          onClick={() => run(() => remove.mutate(membershipId, { onError }))}
          className={cn(actionButtonClass, "text-destructive")}
        >
          Remove
        </Button>
      </>
    );
  }

  function scoutRow(scout: ScoutAccount, target: SilverOwlTeam) {
    return (
      <li
        key={scout.id}
        className="grid gap-3 rounded-2xl border border-border bg-card p-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{scoutLabel(scout)}</p>
          {scout.displayName.trim() ? (
            <p className="truncate text-xs text-muted-foreground">{scout.email}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">{assignmentButtons(scout, target)}</div>
      </li>
    );
  }

  return (
    <div className="grid gap-10">
      <ErrorNote message={actionError} />

      <section
        aria-labelledby="onboarding-heading"
        className="grid gap-4 rounded-3xl border border-primary/20 bg-secondary/60 p-4 shadow-card sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6"
      >
        <div className="min-w-0">
          <h2
            id="onboarding-heading"
            className="font-display text-xl font-bold tracking-[-0.025em]"
          >
            Onboard students
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Add one student or import your whole roster from a CSV, then put each student on their
            teams.{" "}
            {waiting > 0
              ? `${waiting} invited ${waiting === 1 ? "student is" : "students are"} waiting to join.`
              : ""}
          </p>
        </div>
        <Button
          type="button"
          onClick={() => run(() => setOnboarding(true))}
          className="min-h-14 rounded-xl px-6 text-base font-bold"
        >
          <UserPlus aria-hidden="true" /> Add students
        </Button>
      </section>

      <section aria-labelledby="teams-heading">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <h2 id="teams-heading" className="font-display text-xl font-bold tracking-[-0.025em]">
            Silver Owl teams{" "}
            <span className="font-mono text-sm font-medium text-muted-foreground">
              {teams.length}
            </span>
          </h2>
          <Button type="button" onClick={() => openTeamForm("new")} className={primaryButtonClass}>
            <Plus aria-hidden="true" /> Add team
          </Button>
        </div>

        {!team ? (
          <div className="mt-4">
            <EmptyState icon={UsersRound} title="No Silver Owl teams yet">
              Add your teams, such as 3150A, then assign scouts to them. Each team gets its own
              private scouting workspace.
            </EmptyState>
          </div>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Choose a team">
              {teams.map((item) => {
                const selected = item.id === team.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelectTeam(item.id)}
                    className={cn(
                      "inline-flex min-h-12 items-center gap-2 rounded-xl border px-4 font-mono text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-card text-foreground hover:bg-secondary",
                      !item.active && !selected && "text-muted-foreground",
                    )}
                  >
                    {item.team_number}
                    <span className="font-sans text-xs font-medium opacity-80">
                      {splitTeamRoster(scouts, item.id).active.length}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 rounded-3xl border border-border bg-card/60 p-4 shadow-card sm:p-6">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-lg font-semibold text-primary">{team.team_number}</p>
                  <p className="truncate font-display text-xl font-bold tracking-[-0.025em]">
                    {team.team_name}
                  </p>
                  {!team.active ? (
                    <p className="mt-2">
                      <span
                        className={cn(badgeClass, "border-border bg-muted text-muted-foreground")}
                      >
                        Inactive team
                      </span>
                    </p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => openTeamForm(team)}
                  aria-label={`Edit team ${team.team_number}`}
                  className="size-12 rounded-xl p-0"
                >
                  <Pencil aria-hidden="true" />
                </Button>
              </div>
              {!team.active ? (
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  This team is inactive, so its scouts have no access through it until it is made
                  active again.
                </p>
              ) : null}

              <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <h3 className="text-sm font-bold">
                  Assigned scouts{" "}
                  <span className="font-mono font-medium text-muted-foreground">
                    {teamRoster.active.length}
                  </span>
                </h3>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => run(() => setAdding(true))}
                  className={actionButtonClass}
                >
                  <UserPlus aria-hidden="true" /> Add scout
                </Button>
              </div>
              {teamRoster.active.length === 0 ? (
                <p className="mt-3 rounded-2xl border border-dashed border-border p-4 text-sm leading-6 text-muted-foreground">
                  No scouts are assigned to {team.team_number} yet.
                </p>
              ) : (
                <ul className="mt-3 grid gap-2.5">
                  {teamRoster.active.map((scout) => scoutRow(scout, team))}
                </ul>
              )}

              {teamRoster.inactive.length > 0 ? (
                <>
                  <h3 className="mt-6 text-sm font-bold">
                    Inactive assignments{" "}
                    <span className="font-mono font-medium text-muted-foreground">
                      {teamRoster.inactive.length}
                    </span>
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    These scouts cannot see {team.team_number}'s workspace until reactivated.
                  </p>
                  <ul className="mt-3 grid gap-2.5">
                    {teamRoster.inactive.map((scout) => scoutRow(scout, team))}
                  </ul>
                </>
              ) : null}
            </div>
          </>
        )}
      </section>

      <InvitationList invitations={invitations} teams={teams} />

      <section aria-labelledby="scouts-heading">
        <h2 id="scouts-heading" className="font-display text-xl font-bold tracking-[-0.025em]">
          Scout accounts{" "}
          <span className="font-mono text-sm font-medium text-muted-foreground">
            {scouts.length}
          </span>
        </h2>

        {scouts.length === 0 ? (
          <div className="mt-4">
            <EmptyState icon={Users} title="No scouts have registered yet">
              Use Add students to invite your roster, or let scouts create their own account from
              the sign-in page. They appear here as soon as they register.
            </EmptyState>
          </div>
        ) : (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search scouts"
                  placeholder="Search name or email"
                  className={cn(controlClass, "pl-10")}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Filter scouts">
                {[
                  { label: `All ${scouts.length}`, value: false },
                  { label: `Unassigned ${unassigned.length}`, value: true },
                ].map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    aria-pressed={onlyUnassigned === option.value}
                    onClick={() => setOnlyUnassigned(option.value)}
                    className={cn(
                      "min-h-12 rounded-xl border px-4 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                      onlyUnassigned === option.value
                        ? "border-primary bg-secondary text-primary"
                        : "border-input bg-card text-foreground",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {visibleScouts.length === 0 ? (
              <p className="mt-6 text-center text-sm text-muted-foreground">
                {onlyUnassigned && !search.trim()
                  ? "Every registered scout is assigned to a team."
                  : "No scouts match this search."}
              </p>
            ) : (
              <ul className="mt-4 grid gap-2.5 md:grid-cols-2">
                {visibleScouts.map((scout) => (
                  <li
                    key={scout.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-card"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{scoutLabel(scout)}</p>
                      {scout.displayName.trim() ? (
                        <p className="truncate text-xs text-muted-foreground">{scout.email}</p>
                      ) : null}
                      <p className="mt-2 flex flex-wrap gap-1.5">
                        {scout.assignments.length === 0 ? (
                          <span
                            className={cn(
                              badgeClass,
                              "border-destructive/30 bg-destructive/5 text-destructive",
                            )}
                          >
                            Unassigned
                          </span>
                        ) : (
                          teams
                            .filter((item) =>
                              scout.assignments.some((entry) => entry.teamId === item.id),
                            )
                            .map((item) => {
                              const active =
                                item.active &&
                                scout.assignments.some(
                                  (entry) => entry.teamId === item.id && entry.status === "active",
                                );
                              return (
                                <span
                                  key={item.id}
                                  className={cn(
                                    badgeClass,
                                    active
                                      ? "border-primary/20 bg-secondary text-secondary-foreground"
                                      : "border-border bg-muted text-muted-foreground",
                                  )}
                                >
                                  {item.team_number}
                                  {active ? "" : " · inactive"}
                                </span>
                              );
                            })
                        )}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => run(() => setManagingId(scout.id))}
                      aria-label={`Manage teams for ${scoutLabel(scout)}`}
                      className={actionButtonClass}
                    >
                      Teams
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      {editingTeam ? (
        <FormDialog
          open
          onOpenChange={(open) => !open && setEditingTeam(null)}
          title={editingTeam === "new" ? "Add Silver Owl team" : `Edit ${editingTeam.team_number}`}
          description="Each Silver Owl team has its own private scouting workspace, shared only by its assigned scouts and coaches."
          submitLabel={editingTeam === "new" ? "Add team" : "Save changes"}
          pending={saveTeam.isPending}
          error={formError}
          onSubmit={handleSaveTeam}
        >
          <Field label="Team number" htmlFor="owl-team-number" hint="For example 3150A.">
            <input
              id="owl-team-number"
              className={cn(controlClass, "font-mono uppercase")}
              value={teamForm.number}
              onChange={(event) => setTeamForm({ ...teamForm, number: event.target.value })}
              maxLength={12}
              autoCapitalize="characters"
              autoComplete="off"
            />
          </Field>
          <Field label="Team name" htmlFor="owl-team-name">
            <input
              id="owl-team-name"
              className={controlClass}
              value={teamForm.name}
              onChange={(event) => setTeamForm({ ...teamForm, name: event.target.value })}
              maxLength={200}
              autoComplete="off"
            />
          </Field>
          <label className="grid min-h-12 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border border-input bg-card px-3.5 text-sm font-bold">
            <input
              type="checkbox"
              className="size-5 accent-primary"
              checked={teamForm.active}
              onChange={(event) => setTeamForm({ ...teamForm, active: event.target.checked })}
            />
            Team is active
          </label>
        </FormDialog>
      ) : null}

      {onboarding ? (
        <StudentOnboardingDialog
          teams={teams}
          scouts={scouts}
          invitations={invitations}
          onClose={() => setOnboarding(false)}
        />
      ) : null}

      {adding && team ? (
        <Dialog open onOpenChange={(open) => !open && setAdding(false)}>
          <DialogContent className={dialogClass}>
            <DialogHeader className="pr-8 text-left">
              <DialogTitle className="font-display text-xl font-bold tracking-[-0.025em]">
                Add scouts to {team.team_number}
              </DialogTitle>
              <DialogDescription className="text-sm leading-6">
                Registered scouts who are not on this team yet. A scout can be on several teams.
              </DialogDescription>
            </DialogHeader>
            <ErrorNote message={actionError} />
            {teamRoster.available.length === 0 ? (
              <p className="text-sm leading-6 text-muted-foreground">
                {scouts.length === 0
                  ? "No scouts have registered yet."
                  : "Every registered scout is already on this team."}
              </p>
            ) : (
              <ul className="grid gap-2.5">
                {teamRoster.available.map((scout) => scoutRow(scout, team))}
              </ul>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => setAdding(false)}
              className={primaryButtonClass}
            >
              Done
            </Button>
          </DialogContent>
        </Dialog>
      ) : null}

      {managing ? (
        <Dialog open onOpenChange={(open) => !open && setManagingId(null)}>
          <DialogContent className={dialogClass}>
            <DialogHeader className="pr-8 text-left">
              <DialogTitle className="font-display text-xl font-bold tracking-[-0.025em]">
                Teams for {scoutLabel(managing)}
              </DialogTitle>
              <DialogDescription className="text-sm leading-6 break-all">
                {managing.email}
              </DialogDescription>
            </DialogHeader>
            <ErrorNote message={actionError} />
            {teams.length === 0 ? (
              <p className="text-sm leading-6 text-muted-foreground">
                Add a Silver Owl team first, then assign this scout to it.
              </p>
            ) : (
              <ul className="grid gap-2.5">
                {teams.map((item) => {
                  const assignment = managing.assignments.find((entry) => entry.teamId === item.id);
                  return (
                    <li
                      key={item.id}
                      className="grid gap-3 rounded-2xl border border-border bg-card p-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-base font-semibold text-primary">
                          {item.team_number}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {!assignment
                            ? "Not assigned"
                            : assignment.status === "active"
                              ? "Assigned"
                              : "Assignment inactive"}
                          {item.active ? "" : " · team inactive"}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {assignmentButtons(managing, item)}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => setManagingId(null)}
              className={primaryButtonClass}
            >
              Done
            </Button>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
