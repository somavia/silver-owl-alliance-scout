import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { AssignmentStatus, ScoutAccount } from "@/lib/scout-rules";
import { compareTeamNumbers, normalizeTeamNumber } from "@/lib/tournament-rules";

export type SilverOwlTeam = Tables<"silver_owl_teams">;
export type ScoutRoster = { teams: SilverOwlTeam[]; scouts: ScoutAccount[] };

const NOT_ALLOWED = { code: "42501", message: "Not allowed" };

/** Coach-only: the database refuses the account list, and returns no other scouts, for anyone else. */
export const scoutRosterQueryOptions = queryOptions({
  queryKey: ["scout-roster"],
  queryFn: async (): Promise<ScoutRoster> => {
    const [teams, memberships, accounts] = await Promise.all([
      supabase.from("silver_owl_teams").select("*"),
      supabase.from("team_memberships").select("id, profile_id, silver_owl_team_id, status"),
      supabase.rpc("list_scout_accounts"),
    ]);
    if (teams.error) throw teams.error;
    if (memberships.error) throw memberships.error;
    if (accounts.error) throw accounts.error;

    return {
      teams: [...teams.data].sort((a, b) => compareTeamNumbers(a.team_number, b.team_number)),
      scouts: accounts.data.map((account) => ({
        id: account.user_id,
        displayName: account.display_name,
        email: account.email,
        registeredAt: account.registered_at,
        assignments: memberships.data
          .filter((membership) => membership.profile_id === account.user_id)
          .map((membership) => ({
            membershipId: membership.id,
            teamId: membership.silver_owl_team_id,
            status: membership.status,
          })),
      })),
    };
  },
  staleTime: 15_000,
});

export type SilverOwlTeamInput = {
  teamId: string | null;
  teamNumber: string;
  teamName: string;
  active: boolean;
};

export async function saveSilverOwlTeam(input: SilverOwlTeamInput) {
  const values = {
    team_number: normalizeTeamNumber(input.teamNumber),
    team_name: input.teamName.trim(),
    active: input.active,
  };
  const query = input.teamId
    ? supabase.from("silver_owl_teams").update(values).eq("id", input.teamId)
    : supabase.from("silver_owl_teams").insert(values);
  const { data, error } = await query.select("id");
  if (error) throw error;
  const saved = data[0];
  if (!saved) throw NOT_ALLOWED;
  return saved.id;
}

/** Adds the scout to the team, or switches an earlier assignment back on. */
export async function assignScout(input: { profileId: string; teamId: string }) {
  const { data, error } = await supabase
    .from("team_memberships")
    .upsert(
      { profile_id: input.profileId, silver_owl_team_id: input.teamId, status: "active" },
      { onConflict: "profile_id,silver_owl_team_id" },
    )
    .select("id");
  if (error) throw error;
  if (data.length === 0) throw NOT_ALLOWED;
}

export async function setAssignmentStatus(input: {
  membershipId: string;
  status: AssignmentStatus;
}) {
  const { data, error } = await supabase
    .from("team_memberships")
    .update({ status: input.status })
    .eq("id", input.membershipId)
    .select("id");
  if (error) throw error;
  if (data.length === 0) throw NOT_ALLOWED;
}

export async function removeAssignment(membershipId: string) {
  const { data, error } = await supabase
    .from("team_memberships")
    .delete()
    .eq("id", membershipId)
    .select("id");
  if (error) throw error;
  if (data.length === 0) throw NOT_ALLOWED;
}
