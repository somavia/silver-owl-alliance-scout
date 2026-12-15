import { getDataErrorMessage, normalizeTeamNumber } from "@/lib/tournament-rules";

export type InvitationStatus = "pending" | "accepted" | "expired" | "cancelled" | "failed";

export const INVITATION_STATUS_LABELS: Record<InvitationStatus, string> = {
  pending: "Awaiting registration",
  accepted: "Registered",
  expired: "Expired",
  cancelled: "Cancelled",
  failed: "Email failed",
};

/** A pending or failed invitation is still open: it can be claimed, edited, cancelled or re-sent. */
export function isOpenInvitation(status: InvitationStatus) {
  return status === "pending" || status === "failed";
}

/** An open invitation past its expiry counts as expired even before the database is told. */
export function effectiveInvitationStatus(
  status: InvitationStatus,
  expiresAt: string,
  now: Date,
): InvitationStatus {
  return isOpenInvitation(status) && new Date(expiresAt).getTime() <= now.getTime()
    ? "expired"
    : status;
}

export type RosterTeam = { id: string; team_number: string; team_name: string; active: boolean };
export type RosterRow = {
  key: string;
  name: string;
  email: string;
  teamIds: string[];
  /** Team text from the import that matches no Silver Owl team. */
  unknownTeams: string[];
};

/** Adds the team when it is missing, removes it when it is there. */
export function toggleId(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
}

export const MAX_ROSTER_ROWS = 300;
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function normalizeEmail(input: string) {
  return input.trim().toLowerCase();
}

export function isValidEmail(input: string) {
  const email = normalizeEmail(input);
  return email.length <= 254 && EMAIL_PATTERN.test(email);
}

/** Reads comma, semicolon or tab separated text; quoted cells may hold the separator. */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const firstLine = source.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = firstLine.includes(",")
    ? ","
    : firstLine.includes("\t")
      ? "\t"
      : firstLine.includes(";")
        ? ";"
        : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source.charAt(index);
    if (quoted) {
      if (char !== '"') cell += char;
      else if (source.charAt(index + 1) === '"') {
        cell += '"';
        index += 1;
      } else quoted = false;
    } else if (char === '"' && cell.trim() === "") {
      quoted = true;
      cell = "";
    } else if (char === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source.charAt(index + 1) === "\n") index += 1;
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  return rows.filter((cells) => cells.some((value) => value !== ""));
}

function findTeam(text: string, teams: RosterTeam[]) {
  const number = normalizeTeamNumber(text);
  const name = text.trim().toLowerCase();
  return (
    teams.find((team) => team.team_number === number) ??
    teams.find((team) => team.team_name.trim().toLowerCase() === name)
  );
}

/** One team cell may list several teams separated by a semicolon, slash, pipe, ampersand or comma. */
export function matchTeams(cell: string, teams: RosterTeam[]) {
  const teamIds: string[] = [];
  const unknownTeams: string[] = [];
  const whole = cell.trim();
  if (!whole) return { teamIds, unknownTeams };

  const exact = findTeam(whole, teams);
  const parts = exact ? [whole] : whole.split(/[;|/,&\n]+/);
  for (const part of parts) {
    const text = part.trim();
    if (!text) continue;
    const team = findTeam(text, teams);
    if (team) {
      if (!teamIds.includes(team.id)) teamIds.push(team.id);
    } else if (!unknownTeams.includes(text)) unknownTeams.push(text);
  }
  return { teamIds, unknownTeams };
}

export type ParsedRoster = { rows: RosterRow[]; merged: number; problem: string | null };

/**
 * Turns an imported sheet into roster rows. Columns are found by their heading (Name, Email, and
 * every heading that mentions Team); without headings the order is name, email, then teams.
 * A student listed on several lines becomes one row with all their teams.
 */
export function parseRoster(text: string, teams: RosterTeam[], keyPrefix: string): ParsedRoster {
  const table = parseCsv(text);
  const first = table[0];
  if (!first) return { rows: [], merged: 0, problem: "There are no rows to read." };

  const headings = first.map((cell) => cell.toLowerCase());
  const hasHeadings =
    !first.some((cell) => cell.includes("@")) && headings.some((cell) => /e-?mail/.test(cell));

  let emailColumn: number;
  let nameColumns: number[];
  let teamColumns: number[];

  if (hasHeadings) {
    emailColumn = headings.findIndex((cell) => /e-?mail/.test(cell));
    teamColumns = headings.flatMap((cell, index) => (cell.includes("team") ? [index] : []));
    const named = headings.flatMap((cell, index) =>
      index !== emailColumn && !teamColumns.includes(index) && /name|student/.test(cell)
        ? [index]
        : [],
    );
    const full = named.find((index) => !/first|last|given|family|sur/.test(headings[index] ?? ""));
    nameColumns = full !== undefined ? [full] : named;
  } else {
    emailColumn = first.findIndex((cell) => cell.includes("@"));
    if (emailColumn === -1) {
      return {
        rows: [],
        merged: 0,
        problem: "No email column was found. Add a heading row with Name, Email and Team.",
      };
    }
    const nameColumn = emailColumn === 0 ? 1 : 0;
    nameColumns = [nameColumn];
    const widest = Math.max(...table.map((cells) => cells.length));
    teamColumns = [];
    for (let index = Math.max(nameColumn, emailColumn) + 1; index < widest; index += 1) {
      teamColumns.push(index);
    }
  }

  const rows: RosterRow[] = [];
  const byEmail = new Map<string, RosterRow>();
  let merged = 0;

  for (const cells of hasHeadings ? table.slice(1) : table) {
    const name = nameColumns
      .map((index) => cells[index] ?? "")
      .filter(Boolean)
      .join(" ");
    const email = normalizeEmail(cells[emailColumn] ?? "");
    const matched = matchTeams(teamColumns.map((index) => cells[index] ?? "").join(";"), teams);

    const existing = email ? byEmail.get(email) : undefined;
    if (existing) {
      merged += 1;
      for (const id of matched.teamIds)
        if (!existing.teamIds.includes(id)) existing.teamIds.push(id);
      for (const unknown of matched.unknownTeams) {
        if (!existing.unknownTeams.includes(unknown)) existing.unknownTeams.push(unknown);
      }
      if (!existing.name) existing.name = name;
      continue;
    }

    const row: RosterRow = { key: `${keyPrefix}-${rows.length}`, name, email, ...matched };
    rows.push(row);
    if (email) byEmail.set(email, row);
  }

  if (rows.length === 0) return { rows, merged, problem: "There are no students in this file." };
  if (rows.length > MAX_ROSTER_ROWS) {
    return {
      rows: [],
      merged,
      problem: `This file has ${rows.length} students. Import at most ${MAX_ROSTER_ROWS} at a time.`,
    };
  }
  return { rows, merged, problem: null };
}

export type RosterContext = {
  teams: RosterTeam[];
  /** Lower-cased emails of scouts who already have an account. */
  accountEmails: ReadonlySet<string>;
  /** Lower-cased emails with an open invitation. */
  invitedEmails: ReadonlySet<string>;
};

export type RosterCheck = {
  /** Problems that stop this student being onboarded. */
  errors: string[];
  /** Things the coach should know; the student can still be onboarded. */
  notes: string[];
  kind: "new" | "existing" | "invited";
};

/** Checks every roster row. A row is ready when it has no errors. */
export function checkRoster(rows: RosterRow[], context: RosterContext): Map<string, RosterCheck> {
  const seen = new Set<string>();
  const checks = new Map<string, RosterCheck>();

  for (const row of rows) {
    const errors: string[] = [];
    const notes: string[] = [];
    const email = normalizeEmail(row.email);

    if (!row.name.trim()) errors.push("Enter the student's name.");
    else if (row.name.trim().length > 120) errors.push("Keep the name to 120 characters.");

    if (!isValidEmail(email)) errors.push("Enter a valid email address.");
    else if (seen.has(email)) errors.push("This email is already in the roster above.");
    else seen.add(email);

    if (row.teamIds.length === 0) errors.push("Choose at least one team.");

    for (const unknown of row.unknownTeams) {
      notes.push(`"${unknown}" is not a Silver Owl team. Choose the right team below.`);
    }
    for (const team of context.teams) {
      if (!team.active && row.teamIds.includes(team.id)) {
        notes.push(
          `${team.team_number} is inactive, so it gives no access until it is active again.`,
        );
      }
    }

    let kind: RosterCheck["kind"] = "new";
    if (context.accountEmails.has(email)) {
      kind = "existing";
      notes.push("Already has an account. No new account is made; the teams are added to it.");
    } else if (context.invitedEmails.has(email)) {
      kind = "invited";
      notes.push("Already invited. The open invitation is updated instead of adding a second one.");
    }

    checks.set(row.key, { errors, notes, kind });
  }

  return checks;
}

export function countReady(rows: RosterRow[], checks: Map<string, RosterCheck>) {
  return rows.filter((row) => checks.get(row.key)?.errors.length === 0).length;
}

export type OnboardOutcome = "assigned" | "invited" | "awaiting_confirmation";

export const ONBOARD_OUTCOME_LABELS: Record<OnboardOutcome, string> = {
  assigned: "Added to their teams now",
  invited: "Awaiting registration — give them their activation code",
  awaiting_confirmation: "Awaiting registration — their code finishes the account they started",
};

export function getInvitationErrorMessage(error: unknown): string {
  const record =
    typeof error === "object" && error !== null ? (error as Record<string, unknown>) : {};
  const code = record["code"];
  if (code === "42501") return "Only coaches can manage student invitations.";
  if (code === "23505") return "This student already has an open invitation.";
  if (code === "23503") return "One of the chosen teams no longer exists.";
  return getDataErrorMessage(error);
}
