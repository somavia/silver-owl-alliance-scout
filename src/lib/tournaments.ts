import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { compareTeamNumbers, type EventStatus } from "@/lib/tournament-rules";

export type EventRow = Tables<"events">;
export type EventSummary = EventRow & {
  divisionCount: number;
  teamCount: number;
  matchCount: number;
};
export type Division = Tables<"divisions">;
export type EventTeam = Tables<"event_teams"> & { divisionIds: string[] };
export type QualificationMatch = Tables<"qualification_matches"> & {
  red: string[];
  blue: string[];
};
export type EventDetail = {
  event: EventRow;
  divisions: Division[];
  teams: EventTeam[];
  matches: QualificationMatch[];
};

const PAGE_SIZE = 1000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOT_ALLOWED = { code: "42501", message: "Not allowed" };

type Page<T> = { data: T[] | null; error: unknown };

/** The database returns at most 1000 rows per request; large events need every page. */
export async function fetchAll<T>(run: (from: number, to: number) => PromiseLike<Page<T>>) {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await run(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

function firstCount(rows: { count: number }[] | null | undefined) {
  return rows?.[0]?.count ?? 0;
}

export const eventsQueryOptions = queryOptions({
  queryKey: ["events"],
  queryFn: async (): Promise<EventSummary[]> => {
    const { data, error } = await supabase
      .from("events")
      .select("*, divisions(count), event_teams(count), qualification_matches(count)")
      .order("start_date", { ascending: false });
    if (error) throw error;

    return data.map(({ divisions, event_teams, qualification_matches, ...event }) => ({
      ...event,
      divisionCount: firstCount(divisions),
      teamCount: firstCount(event_teams),
      matchCount: firstCount(qualification_matches),
    }));
  },
  staleTime: 15_000,
});

export function eventDetailQueryOptions(eventId: string) {
  return queryOptions({
    queryKey: ["event", eventId],
    queryFn: async (): Promise<EventDetail> => {
      if (!UUID_PATTERN.test(eventId)) throw notFound();

      const [eventResult, divisionsResult, teamRows, matchRows] = await Promise.all([
        supabase.from("events").select("*").eq("id", eventId).maybeSingle(),
        supabase.from("divisions").select("*").eq("event_id", eventId).order("division_name"),
        fetchAll((from, to) =>
          supabase
            .from("event_teams")
            .select("*, event_team_divisions(division_id)")
            .eq("event_id", eventId)
            .order("vex_team_number")
            .range(from, to),
        ),
        fetchAll((from, to) =>
          supabase
            .from("qualification_matches")
            .select("*, match_alliance_teams(event_team_id, alliance, position)")
            .eq("event_id", eventId)
            .order("match_number")
            .order("id")
            .range(from, to),
        ),
      ]);

      if (eventResult.error) throw eventResult.error;
      if (divisionsResult.error) throw divisionsResult.error;
      if (!eventResult.data) throw notFound();

      const teams = teamRows
        .map(({ event_team_divisions, ...team }) => ({
          ...team,
          divisionIds: event_team_divisions.map((link) => link.division_id),
        }))
        .sort((a, b) => compareTeamNumbers(a.vex_team_number, b.vex_team_number));

      const matches = matchRows.map(({ match_alliance_teams, ...match }) => {
        const ordered = [...match_alliance_teams].sort((a, b) => a.position - b.position);
        return {
          ...match,
          red: ordered.filter((row) => row.alliance === "red").map((row) => row.event_team_id),
          blue: ordered.filter((row) => row.alliance === "blue").map((row) => row.event_team_id),
        };
      });

      return { event: eventResult.data, divisions: divisionsResult.data, teams, matches };
    },
    retry: false,
    staleTime: 15_000,
  });
}

/** Scouts only see shared tournament data while assigned to an active Silver Owl team. */
export function scoutAccessQueryOptions(userId: string) {
  return queryOptions({
    queryKey: ["scout-access", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("team_memberships")
        .select("id, silver_owl_teams(id)")
        .eq("profile_id", userId)
        .eq("status", "active");
      if (error) throw error;
      if (data.some((membership) => membership.silver_owl_teams !== null)) return true;

      // Safety net for an invited student whose teams were not switched on when their email was
      // confirmed. The database still refuses unless the email is confirmed.
      const claim = await supabase.rpc("claim_my_scout_invitations");
      if (claim.error || !claim.data) return false;
      const retry = await supabase
        .from("team_memberships")
        .select("id, silver_owl_teams(id)")
        .eq("profile_id", userId)
        .eq("status", "active");
      if (retry.error) throw retry.error;
      return retry.data.some((membership) => membership.silver_owl_teams !== null);
    },
    staleTime: 60_000,
  });
}

export type EventInput = {
  event_name: string;
  vex_event_id: string | null;
  location: string | null;
  start_date: string;
  end_date: string;
  season: string | null;
  status: EventStatus;
};

export async function createEvent(input: EventInput) {
  const { data, error } = await supabase
    .from("events")
    .insert({ ...input, source: "manual" })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

export async function updateEvent(eventId: string, input: EventInput) {
  const { data, error } = await supabase
    .from("events")
    .update(input)
    .eq("id", eventId)
    .select("id");
  if (error) throw error;
  if (data.length === 0) throw NOT_ALLOWED;
}

export async function setEventArchived(eventId: string, archived: boolean) {
  const { data, error } = await supabase
    .from("events")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", eventId)
    .select("id");
  if (error) throw error;
  if (data.length === 0) throw NOT_ALLOWED;
}

export async function saveDivision(eventId: string, divisionId: string | null, name: string) {
  const division_name = name.trim();
  const request = divisionId
    ? supabase.from("divisions").update({ division_name }).eq("id", divisionId).select("id")
    : supabase.from("divisions").insert({ event_id: eventId, division_name }).select("id");
  const { data, error } = await request;
  if (error) throw error;
  if (data.length === 0) throw NOT_ALLOWED;
}

export async function deleteDivision(divisionId: string) {
  const { data, error } = await supabase
    .from("divisions")
    .delete()
    .eq("id", divisionId)
    .select("id");
  if (error) throw error;
  if (data.length === 0) throw NOT_ALLOWED;
}

export type TeamInput = {
  eventId: string;
  teamId: string | null;
  teamNumber: string;
  teamName: string;
  organizationName: string;
  divisionIds: string[];
};

export async function saveTeam(input: TeamInput) {
  const values = {
    vex_team_number: input.teamNumber,
    team_name: input.teamName.trim(),
    organization_name: input.organizationName.trim() || null,
  };
  const request = input.teamId
    ? supabase.from("event_teams").update(values).eq("id", input.teamId).select("id")
    : supabase
        .from("event_teams")
        .insert({ ...values, event_id: input.eventId })
        .select("id");
  const { data, error } = await request;
  if (error) throw error;
  const teamId = data[0]?.id;
  if (!teamId) throw NOT_ALLOWED;

  const { data: existing, error: linkError } = await supabase
    .from("event_team_divisions")
    .select("division_id")
    .eq("event_team_id", teamId);
  if (linkError) throw linkError;

  const current = existing.map((link) => link.division_id);
  const removed = current.filter((id) => !input.divisionIds.includes(id));
  const added = input.divisionIds.filter((id) => !current.includes(id));

  if (removed.length > 0) {
    const { error: removeError } = await supabase
      .from("event_team_divisions")
      .delete()
      .eq("event_team_id", teamId)
      .in("division_id", removed);
    if (removeError) throw removeError;
  }

  if (added.length > 0) {
    const { error: addError } = await supabase.from("event_team_divisions").insert(
      added.map((division_id) => ({
        event_id: input.eventId,
        event_team_id: teamId,
        division_id,
      })),
    );
    if (addError) throw addError;
  }
}

export async function deleteTeam(teamId: string) {
  const { data, error } = await supabase.from("event_teams").delete().eq("id", teamId).select("id");
  if (error) throw error;
  if (data.length === 0) throw NOT_ALLOWED;
}

export type MatchInput = {
  eventId: string;
  matchId: string | null;
  divisionId: string;
  matchNumber: number;
  scheduledAt: string | null;
  fieldName: string;
  red: string[];
  blue: string[];
};

/** One database call saves the match and both alliances together, never half of it. */
export async function saveMatch(input: MatchInput) {
  // The generated types mark every argument as required text; the database accepts
  // null for a new match and for a match without a scheduled time.
  const args = {
    _event_id: input.eventId,
    _match_id: input.matchId,
    _division_id: input.divisionId,
    _match_number: input.matchNumber,
    _scheduled_at: input.scheduledAt,
    _field_name: input.fieldName,
    _red: input.red,
    _blue: input.blue,
  };
  const { error } = await supabase.rpc("save_qualification_match", args as never);
  if (error) throw error;
}

export async function deleteMatch(matchId: string) {
  const { data, error } = await supabase
    .from("qualification_matches")
    .delete()
    .eq("id", matchId)
    .select("id");
  if (error) throw error;
  if (data.length === 0) throw NOT_ALLOWED;
}
