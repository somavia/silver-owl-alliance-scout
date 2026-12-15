import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type ActivationDetails = { name: string; email: string; code: string };

/**
 * The database decides whether name, email and code match one open, unexpired invitation.
 * It answers with nothing for every kind of mismatch, so callers cannot tell them apart.
 */
async function findInvitation(details: ActivationDetails) {
  const { data, error } = await supabaseAdmin.rpc("verify_scout_activation", {
    _email: details.email,
    _name: details.name,
    _code: details.code,
  });
  if (error) throw error;
  return data[0] ?? null;
}

export async function checkActivation(details: ActivationDetails) {
  return (await findInvitation(details)) !== null;
}

/**
 * Creates the student's account (or finishes a never-confirmed one with the same email) only
 * after the invitation matched. The existing sign-up triggers give it the scout role and accept
 * the invitation with exactly the coach-chosen teams; nothing here takes a role or team as input.
 */
export async function activateStudent(
  details: ActivationDetails & { password: string },
): Promise<"ok" | "invalid" | "password"> {
  const invitation = await findInvitation(details);
  if (!invitation) return "invalid";

  const attributes = {
    password: details.password,
    email_confirm: true,
    user_metadata: { display_name: invitation.invited_name },
  };
  const { error } = invitation.existing_user_id
    ? await supabaseAdmin.auth.admin.updateUserById(invitation.existing_user_id, attributes)
    : await supabaseAdmin.auth.admin.createUser({ email: details.email, ...attributes });

  if (!error) return "ok";
  if (error.code === "weak_password") return "password";
  if (error.code === "email_exists") return "invalid";
  throw error;
}
