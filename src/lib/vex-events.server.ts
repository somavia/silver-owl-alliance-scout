// Server-only access to the official VEX Events API. Never import this from a component.
const VEX_API = "https://events.vex.com/api/v2";
const QUALIFICATION_ROUND = "2";

export type VexFailure =
  "not_configured" | "token_rejected" | "rate_limited" | "not_found" | "unavailable";

export class VexError extends Error {
  constructor(public reason: VexFailure) {
    super(reason);
  }
}

type VexPage<T> = { data?: T[]; meta?: { total?: number; last_page?: number; per_page?: number } };
type VexIdInfo = { id: number; name?: string; code?: string | null };
type VexEvent = {
  id: number;
  sku: string;
  name: string;
  start?: string;
  end?: string;
  season?: VexIdInfo;
  program?: VexIdInfo;
  location?: { venue?: string; city?: string; region?: string; country?: string };
  divisions?: { id: number; name?: string; order?: number }[];
};
type VexTeam = { id: number; number: string; team_name?: string; organization?: string };
type VexMatch = {
  id: number;
  name: string;
  round: number;
  matchnum: number;
  scheduled?: string;
  field?: string;
  alliances?: { color: "red" | "blue"; teams?: { team?: VexIdInfo; sitting?: boolean }[] }[];
};

function readToken() {
  const token = process.env["VEX_EVENTS_API_TOKEN"];
  if (!token) throw new VexError("not_configured");
  return token;
}

async function vexGet<T>(path: string, query: [string, string][] = []): Promise<T> {
  const url = new URL(`${VEX_API}${path}`);
  for (const [key, value] of query) url.searchParams.append(key, value);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Bearer ${readToken()}`, Accept: "application/json" },
    });
  } catch (error) {
    if (error instanceof VexError) throw error;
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

/** Read-only check that the official API returns what an import needs. Saves nothing. */
export async function probeVexEvent(sku: string) {
  const events = await vexGet<VexPage<VexEvent>>("/events", [["sku[]", sku]]);
  const event = events.data?.[0];
  if (!event) throw new VexError("not_found");

  const teams = await vexGet<VexPage<VexTeam>>(`/events/${event.id}/teams`, [["per_page", "250"]]);
  const divisions = [];
  for (const division of event.divisions ?? []) {
    const matches = await vexGet<VexPage<VexMatch>>(
      `/events/${event.id}/divisions/${division.id}/matches`,
      [
        ["round[]", QUALIFICATION_ROUND],
        ["per_page", "250"],
      ],
    );
    const first = matches.data?.[0];
    divisions.push({
      id: division.id,
      name: division.name ?? null,
      qualificationMatches: matches.meta?.total ?? null,
      pages: matches.meta?.last_page ?? null,
      sampleMatch: first
        ? {
            name: first.name,
            round: first.round,
            matchnum: first.matchnum,
            scheduled: first.scheduled ?? null,
            field: first.field ?? null,
            alliances: (first.alliances ?? []).map((alliance) => ({
              color: alliance.color,
              teams: (alliance.teams ?? []).map((entry) => entry.team?.name ?? null),
            })),
          }
        : null,
    });
  }

  const sampleTeam = teams.data?.[0];
  return {
    source: VEX_API,
    event: {
      id: event.id,
      sku: event.sku,
      name: event.name,
      start: event.start ?? null,
      end: event.end ?? null,
      season: event.season?.name ?? null,
      program: event.program?.code ?? null,
      venue: event.location?.venue ?? null,
      city: event.location?.city ?? null,
      region: event.location?.region ?? null,
    },
    teams: {
      total: teams.meta?.total ?? null,
      pages: teams.meta?.last_page ?? null,
      perPage: teams.meta?.per_page ?? null,
      sample: sampleTeam
        ? {
            number: sampleTeam.number,
            teamName: sampleTeam.team_name ?? null,
            organization: sampleTeam.organization ?? null,
          }
        : null,
    },
    divisions,
  };
}
