import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { ReportValues } from "@/lib/scouting-rules";
import { compareTeamNumbers } from "@/lib/tournament-rules";
import { fetchAll } from "@/lib/tournaments";

export type Workspace = Pick<
  Tables<"silver_owl_teams">,
  "id" | "team_number" | "team_name" | "active"
>;
export type Report = Tables<"scouting_reports">;
export type Note = Tables<"scouting_notes">;
export type TeamStatus = Tables<"team_scouting_status">;

const NOT_ALLOWED = { code: "42501", message: "Not allowed" };
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The database returns only the Silver Owl teams this person may scout for (all of them for a coach). */
export const workspacesQueryOptions = queryOptions({
  queryKey: ["scouting", "workspaces"],
  queryFn: async (): Promise<Workspace[]> => {
    const { data, error } = await supabase
      .from("silver_owl_teams")
      .select("id, team_number, team_name, active");
    if (error) throw error;
    return [...data].sort((a, b) => compareTeamNumbers(a.team_number, b.team_number));
  },
  staleTime: 60_000,
});

/** Every report, note and mark for one event that the database lets this person see. */
export function eventScoutingQueryOptions(eventId: string) {
  return queryOptions({
    queryKey: ["scouting", "event", eventId],
    queryFn: async () => {
      if (!UUID_PATTERN.test(eventId)) {
        return { reports: [] as Report[], notes: [] as Note[], statuses: [] as TeamStatus[] };
      }
      const [reports, notes, statuses] = await Promise.all([
        fetchAll((from, to) =>
          supabase
            .from("scouting_reports")
            .select("*")
            .eq("event_id", eventId)
            .order("created_at", { ascending: false })
            .order("id")
            .range(from, to),
        ),
        fetchAll((from, to) =>
          supabase
            .from("scouting_notes")
            .select("*")
            .eq("event_id", eventId)
            .order("created_at", { ascending: false })
            .order("id")
            .range(from, to),
        ),
        fetchAll((from, to) =>
          supabase
            .from("team_scouting_status")
            .select("*")
            .eq("event_id", eventId)
            .order("event_team_id")
            .order("silver_owl_team_id")
            .range(from, to),
        ),
      ]);
      return { reports, notes, statuses };
    },
    staleTime: 15_000,
  });
}

/** One VEX team: this event's entry plus everything recorded about the same team number elsewhere. */
export function teamHistoryQueryOptions(eventTeamId: string) {
  return queryOptions({
    queryKey: ["scouting", "team", eventTeamId],
    queryFn: async () => {
      if (!UUID_PATTERN.test(eventTeamId)) throw notFound();

      const teamResult = await supabase
        .from("event_teams")
        .select("*, event_team_divisions(division_id)")
        .eq("id", eventTeamId)
        .maybeSingle();
      if (teamResult.error) throw teamResult.error;
      if (!teamResult.data) throw notFound();
      const { event_team_divisions, ...team } = teamResult.data;

      const appearances = await supabase
        .from("event_teams")
        .select("id, event_id")
        .eq("vex_team_number", team.vex_team_number);
      if (appearances.error) throw appearances.error;
      const ids = appearances.data.map((appearance) => appearance.id);

      const [reports, notes, statuses] = await Promise.all([
        supabase
          .from("scouting_reports")
          .select("*")
          .in("event_team_id", ids)
          .order("created_at", { ascending: false }),
        supabase
          .from("scouting_notes")
          .select("*")
          .in("event_team_id", ids)
          .order("created_at", { ascending: false }),
        supabase.from("team_scouting_status").select("*").eq("event_team_id", eventTeamId),
      ]);
      if (reports.error) throw reports.error;
      if (notes.error) throw notes.error;
      if (statuses.error) throw statuses.error;

      const matchIds = [...new Set(reports.data.map((report) => report.match_id))];
      const matchNumbers: Record<string, number> = {};
      if (matchIds.length > 0) {
        const matches = await supabase
          .from("qualification_matches")
          .select("id, match_number")
          .in("id", matchIds);
        if (matches.error) throw matches.error;
        for (const match of matches.data) matchNumbers[match.id] = match.match_number;
      }

      return {
        team: { ...team, divisionIds: event_team_divisions.map((link) => link.division_id) },
        appearances: appearances.data,
        reports: reports.data,
        notes: notes.data,
        statuses: statuses.data,
        matchNumbers,
      };
    },
    retry: false,
    staleTime: 15_000,
  });
}

export function reportToValues(report: Report): ReportValues {
  return {
    pace: report.pace,
    maxStackHeight: report.max_stack_height,
    colour: report.colour,
    strategy: report.strategy,
    positioning: report.positioning,
    outcome: report.outcome,
    pins: report.pins,
    notes: report.notes ?? "",
  };
}

export type ReportInput = {
  reportId: string | null;
  workspaceId: string;
  eventId: string;
  divisionId: string;
  matchId: string;
  eventTeamId: string;
  values: ReportValues;
};

/** The database sets the author itself and refuses to move a report to another team, match or workspace. */
export async function saveReport(input: ReportInput) {
  const { values } = input;
  const fields = {
    pace: values.pace,
    max_stack_height: values.maxStackHeight,
    colour: values.colour,
    strategy: values.strategy,
    positioning: values.positioning,
    outcome: values.outcome,
    pins: values.pins,
    notes: values.notes.trim() || null,
  };
  const request = input.reportId
    ? supabase.from("scouting_reports").update(fields).eq("id", input.reportId).select("id")
    : supabase
        .from("scouting_reports")
        .insert({
          ...fields,
          silver_owl_team_id: input.workspaceId,
          event_id: input.eventId,
          division_id: input.divisionId,
          match_id: input.matchId,
          event_team_id: input.eventTeamId,
        })
        .select("id");
  const { data, error } = await request;
  if (error) throw error;
  if (data.length === 0) throw NOT_ALLOWED;
}

export async function deleteReport(reportId: string) {
  const { data, error } = await supabase
    .from("scouting_reports")
    .delete()
    .eq("id", reportId)
    .select("id");
  if (error) throw error;
  if (data.length === 0) throw NOT_ALLOWED;
}

export type NoteInput = {
  noteId: string | null;
  workspaceId: string;
  eventId: string;
  eventTeamId: string;
  category: string;
  body: string;
};

export async function saveNote(input: NoteInput) {
  const fields = { category: input.category, body: input.body.trim() };
  const request = input.noteId
    ? supabase.from("scouting_notes").update(fields).eq("id", input.noteId).select("id")
    : supabase
        .from("scouting_notes")
        .insert({
          ...fields,
          silver_owl_team_id: input.workspaceId,
          event_id: input.eventId,
          event_team_id: input.eventTeamId,
        })
        .select("id");
  const { data, error } = await request;
  if (error) throw error;
  if (data.length === 0) throw NOT_ALLOWED;
}

export async function deleteNote(noteId: string) {
  const { data, error } = await supabase
    .from("scouting_notes")
    .delete()
    .eq("id", noteId)
    .select("id");
  if (error) throw error;
  if (data.length === 0) throw NOT_ALLOWED;
}

/** Flag and DNP belong to one workspace; nothing about the team itself is changed or deleted. */
export async function setTeamStatus(input: {
  workspaceId: string;
  eventId: string;
  eventTeamId: string;
  flagged: boolean;
  dnp: boolean;
}) {
  const { data, error } = await supabase
    .from("team_scouting_status")
    .upsert(
      {
        silver_owl_team_id: input.workspaceId,
        event_id: input.eventId,
        event_team_id: input.eventTeamId,
        flagged: input.flagged,
        dnp: input.dnp,
      },
      { onConflict: "silver_owl_team_id,event_team_id" },
    )
    .select("event_team_id");
  if (error) throw error;
  if (data.length === 0) throw NOT_ALLOWED;
}
