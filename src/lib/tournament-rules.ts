import { format, parseISO } from "date-fns";

export type EventStatus = "upcoming" | "active" | "completed" | "cancelled";

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  active: "Active",
  upcoming: "Upcoming",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const MAX_ALLIANCE_TEAMS = 3;

const TEAM_NUMBER_PATTERN = /^[0-9]+[A-Z]+$/;

/** Official VEX team numbers are digits followed by letters, e.g. 1234A. */
export function normalizeTeamNumber(input: string) {
  return input.replace(/\s+/g, "").toUpperCase();
}

export function isValidTeamNumber(input: string) {
  return TEAM_NUMBER_PATTERN.test(normalizeTeamNumber(input));
}

export function compareTeamNumbers(a: string, b: string) {
  const numberA = Number.parseInt(a, 10);
  const numberB = Number.parseInt(b, 10);
  if (numberA !== numberB) return numberA - numberB;
  return a.localeCompare(b);
}

type GroupableEvent = {
  status: EventStatus;
  start_date: string;
  archived_at: string | null;
};

/**
 * Splits events into dashboard sections. Archived events are kept apart so
 * they never crowd the tournament-day view, and never disappear either.
 */
export function groupEvents<T extends GroupableEvent>(events: T[]) {
  const visible = events.filter((event) => !event.archived_at);
  const byStartAscending = (a: T, b: T) => a.start_date.localeCompare(b.start_date);
  const byStartDescending = (a: T, b: T) => b.start_date.localeCompare(a.start_date);

  return {
    active: visible.filter((event) => event.status === "active").sort(byStartAscending),
    upcoming: visible.filter((event) => event.status === "upcoming").sort(byStartAscending),
    completed: visible.filter((event) => event.status === "completed").sort(byStartDescending),
    cancelled: visible.filter((event) => event.status === "cancelled").sort(byStartDescending),
    archived: events.filter((event) => event.archived_at).sort(byStartDescending),
  };
}

export type EventFormValues = {
  eventName: string;
  vexEventId: string;
  location: string;
  startDate: string;
  endDate: string;
  season: string;
  status: EventStatus;
};

export function validateEventForm(values: EventFormValues): string | null {
  if (!values.eventName.trim()) return "Enter the event name.";
  if (values.eventName.trim().length > 250) return "Keep the event name under 250 characters.";
  if (!values.startDate) return "Choose the start date.";
  if (!values.endDate) return "Choose the end date.";
  if (values.endDate < values.startDate) return "The end date must be on or after the start date.";
  if (values.season.trim().length > 120) return "Keep the season under 120 characters.";
  return null;
}

export function validateAlliances(red: string[], blue: string[]): string | null {
  if (red.length < 1 || blue.length < 1) return "Add at least one team to each alliance.";
  if (red.length > MAX_ALLIANCE_TEAMS || blue.length > MAX_ALLIANCE_TEAMS) {
    return `An alliance can have at most ${MAX_ALLIANCE_TEAMS} teams.`;
  }
  if (new Set([...red, ...blue]).size !== red.length + blue.length) {
    return "A team can only appear once in a match.";
  }
  return null;
}

export function formatEventDates(startDate: string, endDate: string) {
  const start = parseISO(startDate);
  const end = parseISO(endDate);
  if (startDate === endDate) return format(start, "MMM d, yyyy");
  if (start.getFullYear() === end.getFullYear()) {
    return `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`;
  }
  return `${format(start, "MMM d, yyyy")} – ${format(end, "MMM d, yyyy")}`;
}

export function formatMatchTime(scheduledAt: string | null) {
  if (!scheduledAt) return "Time not set";
  return format(new Date(scheduledAt), "EEE MMM d · h:mm a");
}

export function toDateTimeLocal(scheduledAt: string | null) {
  if (!scheduledAt) return "";
  return format(new Date(scheduledAt), "yyyy-MM-dd'T'HH:mm");
}

export function fromDateTimeLocal(value: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Turns a database or network failure into a sentence a coach can act on. */
export function getDataErrorMessage(error: unknown): string {
  const record =
    typeof error === "object" && error !== null ? (error as Record<string, unknown>) : {};
  const read = (key: string) => (typeof record[key] === "string" ? record[key] : "");
  const code = read("code");
  const message = read("message");
  const text = `${message} ${read("details")}`;

  if (/failed to fetch|network|offline/i.test(message)) {
    return "Check your internet connection and try again.";
  }

  if (code === "42501") return "Only coaches can change tournament information.";

  if (code === "23505") {
    if (text.includes("event_teams_event_id_vex_team_number_key")) {
      return "This team number is already in this event.";
    }
    if (text.includes("divisions_event_id_division_name_key")) {
      return "This event already has a division with that name.";
    }
    if (text.includes("qualification_matches_division_number_key")) {
      return "That division already has a match with this number.";
    }
    if (text.includes("events_vex_event_id_key")) {
      return "Another event already uses this VEX event ID.";
    }
    if (text.includes("silver_owl_teams_team_number_key")) {
      return "Silver Owl already has a team with that number.";
    }
    if (text.includes("match_alliance_teams")) return "A team can only appear once in a match.";
    return "That already exists.";
  }

  if (code === "23503") {
    if (text.includes("scouting_reports")) {
      return "Scouting reports have been written about this, so it can't be removed.";
    }
    return "This team is in the match schedule. Remove it from those matches first.";
  }

  if (code === "23514") {
    if (text.includes("vex_team_number_check")) {
      return "Team numbers are digits followed by letters, like 1234A.";
    }
    if (/end date/i.test(message)) return "The end date must be on or after the start date.";
    if (message && !message.includes("violates")) return message;
    return "One of the values isn't allowed. Check the form and try again.";
  }

  return "We couldn't complete that. Try again.";
}
