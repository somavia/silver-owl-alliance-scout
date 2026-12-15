import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { syncVexDivisionMatches, syncVexEvent, VexError } from "./vex-events.server";

type CoachCheck = {
  supabase: Parameters<typeof syncVexEvent>[0];
  userId: string;
};

async function isCoach({ supabase, userId }: CoachCheck) {
  const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  return !error && data.some((row) => row.role === "coach");
}

function failure(error: unknown) {
  if (error instanceof VexError) return { ok: false as const, reason: error.reason };
  console.error(error);
  return { ok: false as const, reason: "unavailable" as const };
}

const eventInput = z.union([
  z.object({
    sku: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{4,40}$/),
  }),
  z.object({ eventId: z.string().uuid() }),
]);

/**
 * Coach-only: imports or refreshes one official event, its divisions and teams from
 * events.vex.com. The API token never leaves the server, and every write runs as the
 * signed-in coach so the database's own access rules still apply.
 */
export const syncVexEventFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => eventInput.parse(data))
  .handler(async ({ data, context }) => {
    if (!(await isCoach(context))) return { ok: false as const, reason: "coach_only" as const };
    try {
      return { ok: true as const, result: await syncVexEvent(context.supabase, data) };
    } catch (error) {
      return failure(error);
    }
  });

/** Coach-only: refreshes one division's official qualification matches. */
export const syncVexDivisionMatchesFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ eventId: z.string().uuid(), divisionId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    if (!(await isCoach(context))) return { ok: false as const, reason: "coach_only" as const };
    try {
      return { ok: true as const, result: await syncVexDivisionMatches(context.supabase, data) };
    } catch (error) {
      return failure(error);
    }
  });
