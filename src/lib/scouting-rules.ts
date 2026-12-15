import { format } from "date-fns";

import { compareTeamNumbers, getDataErrorMessage, groupEvents } from "@/lib/tournament-rules";

export type Option = readonly [value: string, label: string];

export const PACE_OPTIONS: readonly Option[] = [
  ["slow", "Slow"],
  ["average", "Average"],
  ["fast", "Fast"],
];
export const COLOUR_OPTIONS: readonly Option[] = [
  ["alliance", "Alliance colour"],
  ["yellow", "Yellow"],
];
export const STRATEGY_OPTIONS: readonly Option[] = [
  ["stacking", "Stacking"],
  ["defending", "Defending"],
];
export const POSITIONING_OPTIONS: readonly Option[] = [
  ["close", "Close"],
  ["side", "Side"],
];
export const OUTCOME_OPTIONS: readonly Option[] = [
  ["success", "Success"],
  ["partial", "Partial"],
  ["fail", "Fail"],
];
export const NOTE_CATEGORIES: readonly Option[] = [
  ["autonomous", "Autonomous"],
  ["driver", "Driver"],
  ["strategy", "Strategy"],
  ["design", "Robot Design / Mechanical"],
];

export const MAX_STACK_HEIGHT = 99;
export const MAX_PINS = 999;
export const MAX_NOTE_LENGTH = 4000;
/** Coaches can look across every Silver Owl workspace at once; writing always needs one team. */
export const ALL_WORKSPACES = "all";

export function optionLabel(options: readonly Option[], value: string | null) {
  return options.find(([candidate]) => candidate === value)?.[1] ?? null;
}

export type ReportValues = {
  pace: string | null;
  maxStackHeight: number | null;
  colour: string | null;
  strategy: string | null;
  positioning: string | null;
  outcome: string | null;
  pins: number;
  notes: string;
};

export const EMPTY_REPORT: ReportValues = {
  pace: null,
  maxStackHeight: null,
  colour: null,
  strategy: null,
  positioning: null,
  outcome: null,
  pins: 0,
  notes: "",
};

/** Plus and minus buttons never go below zero or past the limit. */
export function stepCount(value: number | null, delta: number, max: number) {
  return Math.min(max, Math.max(0, (value ?? 0) + delta));
}

type ReportFields = {
  pace: string | null;
  max_stack_height: number | null;
  colour: string | null;
  strategy: string | null;
  positioning: string | null;
  outcome: string | null;
  pins: number;
};

export function reportSummary(report: ReportFields) {
  const parts: Array<[string, string | null]> = [
    ["Pace", optionLabel(PACE_OPTIONS, report.pace)],
    ["Max stack", report.max_stack_height === null ? null : String(report.max_stack_height)],
    ["Colour", optionLabel(COLOUR_OPTIONS, report.colour)],
    ["Strategy", optionLabel(STRATEGY_OPTIONS, report.strategy)],
    ["Positioning", optionLabel(POSITIONING_OPTIONS, report.positioning)],
    ["Outcome", optionLabel(OUTCOME_OPTIONS, report.outcome)],
    ["Pins", String(report.pins)],
  ];
  return parts.flatMap(([label, value]) => (value === null ? [] : [`${label}: ${value}`]));
}

/** Scouts change only their own reports; coaches can change any. The database enforces the same rule. */
export function canEditReport(report: { created_by: string }, userId: string, isCoach: boolean) {
  return isCoach || report.created_by === userId;
}

export function pickDefaultEvent<
  T extends {
    status: "upcoming" | "active" | "completed" | "cancelled";
    start_date: string;
    archived_at: string | null;
  },
>(events: T[]): T | undefined {
  const groups = groupEvents(events);
  return (
    groups.active[0] ??
    groups.upcoming[0] ??
    groups.completed[0] ??
    groups.cancelled[0] ??
    groups.archived[0]
  );
}

export function resolveWorkspace(
  workspaces: Array<{ id: string; active: boolean }>,
  requested: string | undefined,
  isCoach: boolean,
): string | null {
  if (requested === ALL_WORKSPACES && isCoach) return ALL_WORKSPACES;
  if (requested && workspaces.some((workspace) => workspace.id === requested)) return requested;
  const first = workspaces.find((workspace) => workspace.active) ?? workspaces[0];
  return first?.id ?? (isCoach ? ALL_WORKSPACES : null);
}

export function inWorkspace<T extends { silver_owl_team_id: string }>(
  rows: T[],
  workspace: string | null,
) {
  if (workspace === null) return [];
  if (workspace === ALL_WORKSPACES) return rows;
  return rows.filter((row) => row.silver_owl_team_id === workspace);
}

export type Relation = "with" | "against";

/** From the real schedule: who is on our alliance in some match, and who is on the other one. */
export function teamRelations(
  matches: Array<{ red: string[]; blue: string[] }>,
  ownTeamIds: string[],
) {
  const relations = new Map<string, Set<Relation>>();
  const add = (teamId: string, relation: Relation) => {
    if (ownTeamIds.includes(teamId)) return;
    const set = relations.get(teamId) ?? new Set<Relation>();
    set.add(relation);
    relations.set(teamId, set);
  };
  for (const match of matches) {
    for (const own of ownTeamIds) {
      const onRed = match.red.includes(own);
      if (!onRed && !match.blue.includes(own)) continue;
      (onRed ? match.red : match.blue).forEach((teamId) => add(teamId, "with"));
      (onRed ? match.blue : match.red).forEach((teamId) => add(teamId, "against"));
    }
  }
  return relations;
}

export type DirectoryTeam = {
  id: string;
  number: string;
  name: string;
  divisionIds: string[];
  reportCount: number;
  noteCount: number;
  lastObserved: string | null;
  flagged: boolean;
  dnp: boolean;
  relations: Relation[];
};

export function lastObservedAt(rows: Array<{ created_at: string }>) {
  return rows.reduce<string | null>(
    (latest, row) => (latest === null || row.created_at > latest ? row.created_at : latest),
    null,
  );
}

export function buildDirectory(
  teams: Array<{ id: string; vex_team_number: string; team_name: string; divisionIds: string[] }>,
  reports: Array<{ event_team_id: string; created_at: string }>,
  notes: Array<{ event_team_id: string | null; created_at: string }>,
  statuses: Array<{ event_team_id: string; flagged: boolean; dnp: boolean }>,
  relations: Map<string, Set<Relation>>,
): DirectoryTeam[] {
  return teams.map((team) => {
    const teamReports = reports.filter((report) => report.event_team_id === team.id);
    const teamNotes = notes.filter((note) => note.event_team_id === team.id);
    const marks = statuses.filter((status) => status.event_team_id === team.id);
    return {
      id: team.id,
      number: team.vex_team_number,
      name: team.team_name,
      divisionIds: team.divisionIds,
      reportCount: teamReports.length,
      noteCount: teamNotes.length,
      lastObserved: lastObservedAt([...teamReports, ...teamNotes]),
      flagged: marks.some((mark) => mark.flagged),
      dnp: marks.some((mark) => mark.dnp),
      relations: [...(relations.get(team.id) ?? [])],
    };
  });
}

export type DirectoryFilter = {
  search: string;
  divisionId: string | null;
  relation: Relation | null;
  flaggedOnly: boolean;
};

/** DNP teams sink to the bottom and return to their normal place when restored. */
export function filterDirectory(teams: DirectoryTeam[], filter: DirectoryFilter) {
  const term = filter.search.trim().toLowerCase();
  return teams
    .filter((team) => {
      if (filter.divisionId && !team.divisionIds.includes(filter.divisionId)) return false;
      if (filter.relation && !team.relations.includes(filter.relation)) return false;
      if (filter.flaggedOnly && !team.flagged) return false;
      if (!term) return true;
      return team.number.toLowerCase().includes(term) || team.name.toLowerCase().includes(term);
    })
    .sort((a, b) => Number(a.dnp) - Number(b.dnp) || compareTeamNumbers(a.number, b.number));
}

export function formatWhen(timestamp: string) {
  return format(new Date(timestamp), "MMM d, yyyy · h:mm a");
}

export function getScoutingErrorMessage(error: unknown): string {
  const record =
    typeof error === "object" && error !== null ? (error as Record<string, unknown>) : {};
  const read = (key: string) => (typeof record[key] === "string" ? record[key] : "");
  const code = read("code");
  const text = `${read("message")} ${read("details")}`;

  if (code === "42501") {
    return "You don't have access to that scouting workspace, or this isn't yours to change.";
  }
  if (code === "23505" && text.includes("scouting_reports_one_per_author_key")) {
    return "You already have a report for this team in this match. Open it to edit it.";
  }
  if (code === "23503" && text.includes("scouting_reports")) {
    return "That match or team is no longer in this event. Go back and choose again.";
  }
  return getDataErrorMessage(error);
}
