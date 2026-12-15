import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { probeVexEvent, VexError } from "./vex-events.server";

const skuSchema = z.object({
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{4,40}$/),
});

/**
 * Coach-only, read-only check of one official event on events.vex.com.
 * The API token never leaves the server.
 */
export const checkVexEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => skuSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: roles, error } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    if (error || !roles.some((row) => row.role === "coach")) {
      return { ok: false as const, reason: "coach_only" as const };
    }

    try {
      return { ok: true as const, result: await probeVexEvent(data.sku) };
    } catch (failure) {
      if (failure instanceof VexError) return { ok: false as const, reason: failure.reason };
      console.error(failure);
      return { ok: false as const, reason: "unavailable" as const };
    }
  });
