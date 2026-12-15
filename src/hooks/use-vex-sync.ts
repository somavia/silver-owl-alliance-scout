import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { syncVexDivisionMatchesFn, syncVexEventFn } from "@/lib/vex-events.functions";

const FAILURE_MESSAGES: Record<string, string> = {
  not_configured:
    "The VEX Events access token hasn't been added yet, so official data can't be imported.",
  token_rejected: "VEX Events rejected the access token. It may have expired or been revoked.",
  rate_limited: "VEX Events is limiting requests right now. Wait a minute and try again.",
  not_found: "VEX Events has no event with that code. Check the code and try again.",
  no_vex_id: "Add the official VEX event ID to this event before syncing.",
  coach_only: "Only coaches can import official tournament data.",
  save_failed: "The official data was retrieved but couldn't be saved. Try again.",
  unavailable: "VEX Events couldn't be reached. Check your connection and try again.",
};

export class VexSyncError extends Error {}

export type VexSyncSummary = {
  eventId: string;
  eventName: string;
  teamCount: number;
  skippedTeams: number;
  divisionCount: number;
  matchCount: number;
};

/** Imports or refreshes an official event, then its matches one division at a time. */
export function useVexSync() {
  const queryClient = useQueryClient();
  const syncEvent = useServerFn(syncVexEventFn);
  const syncDivision = useServerFn(syncVexDivisionMatchesFn);
  const [progress, setProgress] = useState("");

  const mutation = useMutation({
    mutationFn: async (input: { sku: string } | { eventId: string }): Promise<VexSyncSummary> => {
      setProgress("Getting the event, divisions and teams…");
      const event = await syncEvent({ data: input });
      if (!event.ok) throw new VexSyncError(FAILURE_MESSAGES[event.reason]);

      const { eventId, divisions } = event.result;
      let matchCount = 0;
      try {
        for (const [index, division] of divisions.entries()) {
          setProgress(
            `Getting qualification matches: ${division.name} (${index + 1} of ${divisions.length})…`,
          );
          const matches = await syncDivision({ data: { eventId, divisionId: division.id } });
          if (!matches.ok) throw new VexSyncError(FAILURE_MESSAGES[matches.reason]);
          matchCount += matches.result.matchCount;
        }
      } finally {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["events"] }),
          queryClient.invalidateQueries({ queryKey: ["event", eventId] }),
        ]);
      }

      return {
        eventId,
        eventName: event.result.eventName,
        teamCount: event.result.teamCount,
        skippedTeams: event.result.skippedTeams,
        divisionCount: divisions.length,
        matchCount,
      };
    },
    onSettled: () => setProgress(""),
  });

  const error = mutation.error
    ? mutation.error instanceof VexSyncError
      ? mutation.error.message
      : (FAILURE_MESSAGES["unavailable"] ?? "")
    : "";

  return { ...mutation, progress, errorMessage: error };
}
