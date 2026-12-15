// Server-only access to the official VEX Events API. Never import this from a component.
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

const VEX_API = "https://events.vex.com/api/v2";
const QUALIFICATION_ROUND = "2";
const PER_PAGE = "250";
const MAX_PAGES = 40;
const TEAM_NUMBER_PATTERN = /^[0-9]+[A-Z]+$/;

type Db = SupabaseClient<Database>;

export type VexFailure =
  | "not_configured"
  | "token_rejected"
  | "rate_limited"
  | "not_found"
  | "unavailable"
  | "no_vex_id"
  | "save_failed";

export class VexError extends Error {
  constructor(public reason: VexFailure) {
    super(reason);
  }
}

type VexPage<T> = { data?: T[]; meta?: { last_page?: number } };
type VexIdInfo = { id: number; name?: string };
type VexEvent = {
  id: number;
  sku: string;
  name: string;
  start?: string;
  end?: string;
  ongoing?: boolean;
  season?: VexIdInfo;
  location?: { venue?: string | null; city?: string | null; region?: string | null };
  divisions?: { id: number; name?: string }[];
};
type VexTeam = { number: string; team_name?: string | null; organization?: string | null };
type VexMatch = {
  id: number;
  matchnum: number;
  scheduled?: string | null;
  field?: string | null;
  alliances?: { color: "red" | "blue"; teams?: { team?: VexIdInfo }[] }[];
};

async function vexGet<T>(path: string, query: [string, string][] = []): Promise<T> {
  const token = process.env["VEX_EVENTS_API_TOKEN"];
  if (!token) throw new VexError("not_configured");

  const url = new URL(`${VEX_API}${path}`);
  for (const [key, value] of query) url.searchParams.append(key, value);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    });
  } catch {
    throw new VexError("unavailable");
  }

  if (response.status === 401) throw new VexError("token_rejected");
  if (response.status === 403 || response.status === 429) throw new VexError("rate_limited");
  if (response.status === 404) throw new VexError("not_found");
  if (!response.ok) {
    console.error("VEX Events error", response.status, path);
    throw new VexError("unavailable");
  }
  return (await response.json()) as T;
}

/** The API pages its lists; an import needs every page, not just the first. */
async function vexGetAll<T>(path: string, query: [string, string][] = []) {
  const rows: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await vexGet<VexPage<T>>(path, [
      ...query,
      ["per_page", PER_PAGE],
      ["page", String(page)],
    ]);
    rows.push(...(result.data ?? []));
    if (page >= (result.meta?.last_page ?? 1)) break;
  }
  return rows;
}

function found<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) {
    console.error("VEX sync could not save", result.error.message);
    throw new VexError("save_failed");
  }
  return result.data;
}

function saved<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  const data = found(result);
  if (data === null || data === undefined) throw new VexError("save_failed");
  return data;
}

function chunk<T>(rows: T[], size: number) {
  const chunks: T[][] = [];
  for (let index = 0; index < rows.length; index += size) {
    chunks.push(rows.slice(index, index + size));
  }
  return chunks;
}

async function findVexEvent(sku: string) {
  const events = await vexGet<VexPage<VexEvent>>("/events", [["sku[]", sku]]);
  const event = events.data?.find((candidate) => candidate.sku.toUpperCase() === sku);
  if (!event) throw new VexError("not_found");
  return event;
}

async function loadEventTeamIds(supabase: Db, eventId: string) {
  const ids = new Map<string, string>();
  for (let from = 0; ; from += 1000) {
    const rows = saved(
      await supabase
        .from("event_teams")
        .select("id, vex_team_number")
        .eq("event_id", eventId)
        .order("id")
        .range(from, from + 999),
    );
    for (const row of rows) ids.set(row.vex_team_number, row.id);
    if (rows.length < 1000) return ids;
  }
}

export function deriveStatus(startDate: string, endDate: string, ongoing: boolean, today: string) {
  if (ongoing || (startDate <= today && today <= endDate)) return "active" as const;
  return endDate < today ? ("completed" as const) : ("upcoming" as const);
}

/**
 * Imports or refreshes one official event with its divisions and teams, as the
 * signed-in coach. Matches are synced per division afterwards.
 */
export async function syncVexEvent(supabase: Db, input: { sku?: string; eventId?: string }) {
  let existing = null;
  if (input.eventId) {
    existing = found(
      await supabase.from("events").select("*").eq("id", input.eventId).maybeSingle(),
    );
    if (!existing) throw new VexError("not_found");
  }

  const sku = (existing?.vex_event_id ?? input.sku ?? "").trim().toUpperCase();
  if (!sku) throw new VexError("no_vex_id");

  if (!existing) {
    existing = found(
      await supabase.from("events").select("*").eq("vex_event_id", sku).maybeSingle(),
    );
  }

  const official = await findVexEvent(sku);
  const startDate = (official.start ?? "").slice(0, 10);
  const endDate = (official.end ?? "").slice(0, 10) || startDate;
  const location =
    [official.location?.venue, official.location?.city, official.location?.region]
      .filter((part): part is string => Boolean(part?.trim()))
      .join(", ") || null;
  const now = new Date().toISOString();
  const officialFields = {
    event_name: official.name.trim().slice(0, 250),
    location,
    start_date: startDate,
    end_date: endDate < startDate ? startDate : endDate,
    season: official.season?.name?.trim().slice(0, 120) || null,
  };

  let eventId: string;
  const created = !existing;
  if (!existing) {
    if (!startDate) throw new VexError("unavailable");
    const row = saved(
      await supabase
        .from("events")
        .insert({
          ...officialFields,
          vex_event_id: sku,
          source: "vex_import",
          status: deriveStatus(
            startDate,
            officialFields.end_date,
            Boolean(official.ongoing),
            now.slice(0, 10),
          ),
          last_synced_at: now,
        })
        .select("id")
        .single(),
    );
    eventId = row.id;
  } else {
    eventId = existing.id;
    // A hand-made event keeps the coach's own name and dates; only gaps are filled.
    const update =
      existing.source === "vex_import" && startDate
        ? { ...officialFields, last_synced_at: now }
        : { last_synced_at: now, season: existing.season ?? officialFields.season };
    const rows = saved(await supabase.from("events").update(update).eq("id", eventId).select("id"));
    if (rows.length === 0) throw new VexError("save_failed");
  }

  const currentDivisions = saved(
    await supabase.from("divisions").select("*").eq("event_id", eventId),
  );
  const divisions: { id: string; name: string }[] = [];
  for (const division of official.divisions ?? []) {
    const vexId = String(division.id);
    const name = (division.name ?? `Division ${division.id}`).trim().slice(0, 200);
    const match =
      currentDivisions.find((row) => row.vex_division_id === vexId) ??
      currentDivisions.find(
        (row) => !row.vex_division_id && row.division_name.toLowerCase() === name.toLowerCase(),
      );

    if (!match) {
      const row = saved(
        await supabase
          .from("divisions")
          .insert({ event_id: eventId, division_name: name, vex_division_id: vexId })
          .select("id")
          .single(),
      );
      divisions.push({ id: row.id, name });
    } else {
      if (match.vex_division_id !== vexId) {
        saved(
          await supabase
            .from("divisions")
            .update({ vex_division_id: vexId })
            .eq("id", match.id)
            .select("id"),
        );
      }
      divisions.push({ id: match.id, name: match.division_name });
    }
  }

  const officialTeams = await vexGetAll<VexTeam>(`/events/${official.id}/teams`);
  const teamRows = new Map<string, Database["public"]["Tables"]["event_teams"]["Insert"]>();
  let skippedTeams = 0;
  for (const team of officialTeams) {
    const number = team.number.trim().toUpperCase();
    if (!TEAM_NUMBER_PATTERN.test(number)) {
      skippedTeams += 1;
      continue;
    }
    teamRows.set(number, {
      event_id: eventId,
      vex_team_number: number,
      team_name: team.team_name?.trim().slice(0, 200) || number,
      organization_name: team.organization?.trim() || null,
      source: "vex_import",
    });
  }
  for (const rows of chunk([...teamRows.values()], 500)) {
    saved(
      await supabase
        .from("event_teams")
        .upsert(rows, { onConflict: "event_id,vex_team_number" })
        .select("id"),
    );
  }

  // With a single division every team belongs to it; otherwise matches reveal the division.
  const onlyDivision = divisions.length === 1 ? divisions[0] : undefined;
  if (onlyDivision) {
    const teamIds = await loadEventTeamIds(supabase, eventId);
    const links = [...teamRows.keys()].flatMap((number) => {
      const teamId = teamIds.get(number);
      return teamId
        ? [{ event_id: eventId, event_team_id: teamId, division_id: onlyDivision.id }]
        : [];
    });
    for (const rows of chunk(links, 500)) {
      saved(
        await supabase
          .from("event_team_divisions")
          .upsert(rows, { onConflict: "event_team_id,division_id", ignoreDuplicates: true })
          .select("division_id"),
      );
    }
  }

  return {
    eventId,
    eventName: created
      ? officialFields.event_name
      : (existing?.event_name ?? officialFields.event_name),
    created,
    divisions,
    teamCount: teamRows.size,
    skippedTeams,
  };
}

/** Refreshes one division's official qualification matches and alliance line-ups. */
export async function syncVexDivisionMatches(
  supabase: Db,
  input: { eventId: string; divisionId: string },
) {
  const event = found(
    await supabase.from("events").select("vex_event_id").eq("id", input.eventId).maybeSingle(),
  );
  const division = found(
    await supabase
      .from("divisions")
      .select("vex_division_id")
      .eq("id", input.divisionId)
      .eq("event_id", input.eventId)
      .maybeSingle(),
  );
  if (!event?.vex_event_id || !division?.vex_division_id) throw new VexError("no_vex_id");

  const official = await findVexEvent(event.vex_event_id.toUpperCase());
  const officialMatches = await vexGetAll<VexMatch>(
    `/events/${official.id}/divisions/${division.vex_division_id}/matches`,
    [["round[]", QUALIFICATION_ROUND]],
  );

  const byNumber = new Map<number, VexMatch>();
  for (const match of officialMatches) {
    if (match.matchnum >= 1 && match.matchnum <= 9999 && !byNumber.has(match.matchnum)) {
      byNumber.set(match.matchnum, match);
    }
  }
  if (byNumber.size === 0) return { matchCount: 0 };

  let teamIds = await loadEventTeamIds(supabase, input.eventId);
  const unknown = new Set<string>();
  for (const match of byNumber.values()) {
    for (const alliance of match.alliances ?? []) {
      for (const entry of alliance.teams ?? []) {
        const number = entry.team?.name?.trim().toUpperCase() ?? "";
        if (TEAM_NUMBER_PATTERN.test(number) && !teamIds.has(number)) unknown.add(number);
      }
    }
  }
  if (unknown.size > 0) {
    // A team in the official schedule but not yet in the team list: keep its number as its label.
    saved(
      await supabase
        .from("event_teams")
        .upsert(
          [...unknown].map((number) => ({
            event_id: input.eventId,
            vex_team_number: number,
            team_name: number,
            source: "vex_import" as const,
          })),
          { onConflict: "event_id,vex_team_number", ignoreDuplicates: true },
        )
        .select("id"),
    );
    teamIds = await loadEventTeamIds(supabase, input.eventId);
  }

  const matchRows = [...byNumber.values()].map((match) => ({
    event_id: input.eventId,
    division_id: input.divisionId,
    match_number: match.matchnum,
    scheduled_at: match.scheduled ?? null,
    field_name: match.field?.trim().slice(0, 80) || null,
    vex_match_id: String(match.id),
    source: "vex_import" as const,
  }));
  const matchIds = new Map<number, string>();
  for (const rows of chunk(matchRows, 500)) {
    const savedRows = saved(
      await supabase
        .from("qualification_matches")
        .upsert(rows, { onConflict: "division_id,match_number" })
        .select("id, match_number"),
    );
    for (const row of savedRows) matchIds.set(row.match_number, row.id);
  }

  const lineups: Database["public"]["Tables"]["match_alliance_teams"]["Insert"][] = [];
  const links = new Map<string, { event_id: string; event_team_id: string; division_id: string }>();
  for (const [number, match] of byNumber) {
    const matchId = matchIds.get(number);
    if (!matchId) continue;
    const used = new Set<string>();
    for (const alliance of match.alliances ?? []) {
      if (alliance.color !== "red" && alliance.color !== "blue") continue;
      let position = 0;
      for (const entry of alliance.teams ?? []) {
        const teamId = teamIds.get(entry.team?.name?.trim().toUpperCase() ?? "");
        if (!teamId || used.has(teamId) || position >= 3) continue;
        used.add(teamId);
        position += 1;
        lineups.push({
          match_id: matchId,
          event_id: input.eventId,
          event_team_id: teamId,
          alliance: alliance.color,
          position,
        });
        links.set(teamId, {
          event_id: input.eventId,
          event_team_id: teamId,
          division_id: input.divisionId,
        });
      }
    }
  }

  for (const ids of chunk([...matchIds.values()], 150)) {
    saved(
      await supabase
        .from("match_alliance_teams")
        .delete()
        .eq("event_id", input.eventId)
        .in("match_id", ids)
        .select("match_id"),
    );
  }
  for (const rows of chunk(lineups, 500)) {
    saved(await supabase.from("match_alliance_teams").insert(rows).select("match_id"));
  }
  for (const rows of chunk([...links.values()], 500)) {
    saved(
      await supabase
        .from("event_team_divisions")
        .upsert(rows, { onConflict: "event_team_id,division_id", ignoreDuplicates: true })
        .select("division_id"),
    );
  }

  return { matchCount: matchIds.size };
}
