import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { activateStudent, checkActivation } from "./student-activation.server";

const details = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().min(3).max(254),
  code: z.string().trim().min(1).max(40),
});

/**
 * Public by design: a student has no account yet. Both functions only answer "matched" or
 * "did not match", and the service key they use never leaves the server.
 */
export const checkStudentActivationFn = createServerFn({ method: "POST" })
  .inputValidator((input) => details.parse(input))
  .handler(async ({ data }) => {
    try {
      return { ok: await checkActivation(data) };
    } catch (error) {
      console.error(error);
      return { ok: false, unavailable: true };
    }
  });

export const activateStudentFn = createServerFn({ method: "POST" })
  .inputValidator((input) => details.extend({ password: z.string().min(8).max(72) }).parse(input))
  .handler(async ({ data }): Promise<{ result: "ok" | "invalid" | "password" | "unavailable" }> => {
    try {
      return { result: await activateStudent(data) };
    } catch (error) {
      console.error(error);
      return { result: "unavailable" };
    }
  });
