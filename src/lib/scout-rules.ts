import { isValidTeamNumber } from "@/lib/tournament-rules";

export type AssignmentStatus = "active" | "inactive";
export type Assignment = { membershipId: string; teamId: string; status: AssignmentStatus };
export type ScoutAccount = {
  id: string;
  displayName: string;
  email: string;
  registeredAt: string;
  assignments: Assignment[];
};

export function scoutLabel(scout: Pick<ScoutAccount, "displayName" | "email">) {
  return scout.displayName.trim() || scout.email || "Unnamed scout";
}

/** Who is on a team, who was switched off, and who could still be added. */
export function splitTeamRoster(scouts: ScoutAccount[], teamId: string) {
  const active: ScoutAccount[] = [];
  const inactive: ScoutAccount[] = [];
  const available: ScoutAccount[] = [];

  for (const scout of scouts) {
    const assignment = scout.assignments.find((item) => item.teamId === teamId);
    if (!assignment) available.push(scout);
    else if (assignment.status === "active") active.push(scout);
    else inactive.push(scout);
  }

  return { active, inactive, available };
}

/** A scout has access only through an active assignment to a team that is itself active. */
export function isUnassigned(scout: ScoutAccount, activeTeamIds: ReadonlySet<string>) {
  return !scout.assignments.some(
    (item) => item.status === "active" && activeTeamIds.has(item.teamId),
  );
}

export function validateSilverOwlTeam(teamNumber: string, teamName: string): string | null {
  if (!isValidTeamNumber(teamNumber)) {
    return "Enter the team number as digits followed by letters, like 3150A.";
  }
  if (!teamName.trim()) return "Enter the team name.";
  return null;
}
