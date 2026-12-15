import { Check, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { useMemo, useState } from "react";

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
  getDataErrorMessage,
  isValidTeamNumber,
  normalizeTeamNumber,
} from "@/lib/tournament-rules";
import { deleteTeam, saveTeam, type EventDetail, type EventTeam } from "@/lib/tournaments";
import { cn } from "@/lib/utils";

type TeamForm = { number: string; name: string; organization: string; divisionIds: string[] };

export function TeamPanel({ detail, isCoach }: { detail: EventDetail; isCoach: boolean }) {
  const eventId = detail.event.id;
  const [search, setSearch] = useState("");
  const [divisionFilter, setDivisionFilter] = useState("all");
  const [editing, setEditing] = useState<EventTeam | "new" | null>(null);
  const [removing, setRemoving] = useState<EventTeam | null>(null);
  const [form, setForm] = useState<TeamForm>({
    number: "",
    name: "",
    organization: "",
    divisionIds: [],
  });
  const [error, setError] = useState("");

  const save = useEventMutation(
    eventId,
    () =>
      saveTeam({
        eventId,
        teamId: editing && editing !== "new" ? editing.id : null,
        teamNumber: normalizeTeamNumber(form.number),
        teamName: form.name,
        organizationName: form.organization,
        divisionIds: form.divisionIds,
      }),
    () => setEditing(null),
  );
  const remove = useEventMutation(
    eventId,
    (id: string) => deleteTeam(id),
    () => setRemoving(null),
  );

  const divisionNames = useMemo(
    () => new Map(detail.divisions.map((division) => [division.id, division.division_name])),
    [detail.divisions],
  );

  const visibleTeams = useMemo(() => {
    const term = search.trim().toLowerCase();
    return detail.teams.filter((team) => {
      if (divisionFilter === "none" && team.divisionIds.length > 0) return false;
      if (
        divisionFilter !== "all" &&
        divisionFilter !== "none" &&
        !team.divisionIds.includes(divisionFilter)
      ) {
        return false;
      }
      if (!term) return true;
      return (
        team.vex_team_number.toLowerCase().includes(term) ||
        team.team_name.toLowerCase().includes(term) ||
        (team.organization_name ?? "").toLowerCase().includes(term)
      );
    });
  }, [detail.teams, divisionFilter, search]);

  function openForm(target: EventTeam | "new") {
    const onlyDivision = detail.divisions.length === 1 ? detail.divisions[0] : undefined;
    setForm(
      target === "new"
        ? {
            number: "",
            name: "",
            organization: "",
            divisionIds: onlyDivision ? [onlyDivision.id] : [],
          }
        : {
            number: target.vex_team_number,
            name: target.team_name,
            organization: target.organization_name ?? "",
            divisionIds: target.divisionIds,
          },
    );
    setError("");
    setEditing(target);
  }

  function handleSave() {
    if (!isValidTeamNumber(form.number)) {
      return setError("Enter the team number as digits followed by letters, like 1234A.");
    }
    if (!form.name.trim()) return setError("Enter the team name.");
    setError("");
    save.mutate(undefined, { onError: (e) => setError(getDataErrorMessage(e)) });
  }

  function toggleDivision(divisionId: string) {
    setForm((current) => ({
      ...current,
      divisionIds: current.divisionIds.includes(divisionId)
        ? current.divisionIds.filter((id) => id !== divisionId)
        : [...current.divisionIds, divisionId],
    }));
  }

  return (
    <section aria-labelledby="teams-heading">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h2 id="teams-heading" className="font-display text-xl font-bold tracking-[-0.025em]">
          Teams{" "}
          <span className="font-mono text-sm font-medium text-muted-foreground">
            {detail.teams.length}
          </span>
        </h2>
        {isCoach ? (
          <Button type="button" onClick={() => openForm("new")} className={primaryButtonClass}>
            <Plus aria-hidden="true" /> Add team
          </Button>
        ) : null}
      </div>

      {detail.teams.length === 0 ? (
        <div className="mt-4">
          <EmptyState icon={Users} title="No teams yet">
            {isCoach
              ? "Add the teams attending this event. Each team is stored once and can be linked to divisions."
              : "A coach hasn't added the teams for this event yet."}
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search teams"
                placeholder="Search number or name"
                className={cn(controlClass, "pl-10")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {detail.divisions.length > 0 ? (
              <select
                aria-label="Filter teams by division"
                className={controlClass}
                value={divisionFilter}
                onChange={(e) => setDivisionFilter(e.target.value)}
              >
                <option value="all">All divisions</option>
                {detail.divisions.map((division) => (
                  <option key={division.id} value={division.id}>
                    {division.division_name}
                  </option>
                ))}
                <option value="none">No division</option>
              </select>
            ) : null}
          </div>

          {visibleTeams.length === 0 ? (
            <p className="mt-6 text-center text-sm text-muted-foreground">
              No teams match this search.
            </p>
          ) : (
            <ul className="mt-4 grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
              {visibleTeams.map((team) => (
                <li
                  key={team.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-card"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-base font-semibold text-primary">
                      {team.vex_team_number}
                    </p>
                    <p className="truncate text-sm font-bold">{team.team_name}</p>
                    {team.organization_name ? (
                      <p className="truncate text-xs text-muted-foreground">
                        {team.organization_name}
                      </p>
                    ) : null}
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {team.divisionIds.length > 0
                        ? team.divisionIds.map((id) => divisionNames.get(id) ?? "").join(", ")
                        : "No division"}
                    </p>
                  </div>
                  {isCoach ? (
                    <div className="flex shrink-0 gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => openForm(team)}
                        aria-label={`Edit team ${team.vex_team_number}`}
                        className="size-12 rounded-xl p-0"
                      >
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setError("");
                          setRemoving(team);
                        }}
                        aria-label={`Remove team ${team.vex_team_number}`}
                        className="size-12 rounded-xl p-0 text-destructive"
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {editing ? (
        <FormDialog
          open
          onOpenChange={(open) => !open && setEditing(null)}
          title={editing === "new" ? "Add team" : `Edit team ${editing.vex_team_number}`}
          description="Use the official team number and name. A team number can only be in an event once."
          submitLabel={editing === "new" ? "Add team" : "Save changes"}
          pending={save.isPending}
          error={error}
          onSubmit={handleSave}
        >
          <Field label="Team number" htmlFor="team-number" hint="For example 1234A.">
            <input
              id="team-number"
              className={cn(controlClass, "font-mono uppercase")}
              value={form.number}
              onChange={(e) => setForm({ ...form, number: e.target.value })}
              maxLength={12}
              autoCapitalize="characters"
              autoComplete="off"
            />
          </Field>
          <Field label="Team name" htmlFor="team-name">
            <input
              id="team-name"
              className={controlClass}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              maxLength={200}
              autoComplete="off"
            />
          </Field>
          <Field label="Organization" htmlFor="team-organization" hint="Optional. School or club.">
            <input
              id="team-organization"
              className={controlClass}
              value={form.organization}
              onChange={(e) => setForm({ ...form, organization: e.target.value })}
              maxLength={200}
              autoComplete="off"
            />
          </Field>
          {detail.divisions.length > 0 ? (
            <fieldset>
              <legend className="mb-1.5 text-sm font-bold">Divisions</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {detail.divisions.map((division) => {
                  const selected = form.divisionIds.includes(division.id);
                  return (
                    <button
                      key={division.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleDivision(division.id)}
                      className={cn(
                        "grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border px-3.5 text-left text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                        selected
                          ? "border-primary bg-secondary text-primary"
                          : "border-input bg-card text-foreground",
                      )}
                    >
                      <span className="truncate">{division.division_name}</span>
                      {selected ? <Check className="size-4" aria-hidden="true" /> : null}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : null}
        </FormDialog>
      ) : null}

      {removing ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setRemoving(null)}
          title={`Remove team ${removing.vex_team_number}?`}
          description={`${removing.team_name} will be removed from this event and its divisions.`}
          confirmLabel="Remove team"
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
