import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import {
  effectiveInvitationStatus,
  getInvitationErrorMessage,
  type InvitationStatus,
  type OnboardOutcome,
} from "@/lib/invitation-rules";

export type ScoutInvitation = {
  id: string;
  email: string;
  displayName: string;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
  acceptedAt: string | null;
  teamIds: string[];
};

const NOT_ALLOWED = { code: "42501", message: "Not allowed" };
const OPEN_STATUSES: InvitationStatus[] = ["pending", "failed"];

/**
 * Coach-only: the database returns no invitations to anyone else. Shares the "scout-roster" key
 * prefix so every roster write refreshes it.
 */
export const scoutInvitationsQueryOptions = queryOptions({
  queryKey: ["scout-roster", "invitations"],
  queryFn: async (): Promise<ScoutInvitation[]> => {
    const now = new Date();
    // Record invitations that ran out, so the saved state matches what coaches see.
    const swept = await supabase
      .from("scout_invitations")
      .update({ status: "expired" })
      .in("status", OPEN_STATUSES)
      .lte("expires_at", now.toISOString());
    if (swept.error) throw swept.error;

    const { data, error } = await supabase
      .from("scout_invitations")
      .select(
        "id, email, display_name, status, expires_at, created_at, accepted_at, scout_invitation_teams(silver_owl_team_id)",
      )
      .order("created_at", { ascending: false });
    if (error) throw error;

    return data.map((row) => ({
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      status: effectiveInvitationStatus(row.status, row.expires_at, now),
      expiresAt: row.expires_at,
      createdAt: row.created_at,
      acceptedAt: row.accepted_at,
      teamIds: row.scout_invitation_teams.map((team) => team.silver_owl_team_id),
    }));
  },
  staleTime: 15_000,
});

export type StudentInput = { key: string; name: string; email: string; teamIds: string[] };
export type StudentResult =
  | { key: string; outcome: OnboardOutcome; error?: never }
  | { key: string; outcome?: never; error: string };

function isOutcome(value: string): value is OnboardOutcome {
  return value === "assigned" || value === "invited" || value === "awaiting_confirmation";
}

/**
 * Onboards students one by one through the coach-only database action, which looks each email up
 * on the server: a confirmed scout is added to the teams at once, everyone else gets an invitation.
 * One student failing never stops the others.
 */
export async function onboardStudents(input: {
  students: StudentInput[];
  onProgress?: (done: number) => void;
}): Promise<StudentResult[]> {
  const results: StudentResult[] = [];
  for (const student of input.students) {
    const { data, error } = await supabase.rpc("onboard_scout", {
      _email: student.email,
      _display_name: student.name,
      _team_ids: student.teamIds,
    });
    const outcome = data?.[0]?.outcome;
    if (error) results.push({ key: student.key, error: getInvitationErrorMessage(error) });
    else if (outcome && isOutcome(outcome)) results.push({ key: student.key, outcome });
    else results.push({ key: student.key, error: "Something went wrong. Try this student again." });
    input.onProgress?.(results.length);
  }
  return results;
}

/** Changes an open invitation's name and teams in one step. The email cannot be changed. */
export async function updateInvitation(input: {
  invitationId: string;
  displayName: string;
  teamIds: string[];
}) {
  const { error } = await supabase.rpc("update_scout_invitation", {
    _invitation_id: input.invitationId,
    _display_name: input.displayName.trim(),
    _team_ids: input.teamIds,
  });
  if (error) throw error;
}

/** Cancels an open invitation, or reopens a cancelled or expired one for a fresh validity period. */
export async function setInvitationStatus(input: {
  invitationId: string;
  status: "cancelled" | "pending";
}) {
  const { data, error } = await supabase
    .from("scout_invitations")
    .update({ status: input.status })
    .eq("id", input.invitationId)
    .select("id");
  if (error) throw error;
  if (data.length === 0) throw NOT_ALLOWED;
}
