import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export const authUserQueryOptions = queryOptions({
  queryKey: ["auth", "user"],
  queryFn: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    return data.user;
  },
  retry: false,
  staleTime: 30_000,
});

export function accountQueryOptions(userId: string) {
  return queryOptions({
    queryKey: ["account", userId],
    queryFn: async () => {
      const [profileResult, rolesResult] = await Promise.all([
        supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", userId),
      ]);

      if (profileResult.error) throw profileResult.error;
      if (rolesResult.error) throw rolesResult.error;

      return {
        displayName: profileResult.data?.display_name ?? "",
        roles: rolesResult.data.map((row) => row.role),
      };
    },
    retry: false,
    staleTime: 60_000,
  });
}

export async function signInWithEmail(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function registerWithEmail(displayName: string, email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: displayName.trim() },
      emailRedirectTo: window.location.origin,
    },
  });

  if (error) throw error;
  return data.session ? "signed-in" : "confirm-email";
}

export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (error) throw error;
}

export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

export function getAuthErrorMessage(error: unknown) {
  const code =
    typeof error === "object" && error !== null && "code" in error ? String(error.code) : undefined;
  const fallback = error instanceof Error ? error.message : "";

  if (/failed to fetch|network|offline/i.test(fallback)) {
    return "Check your internet connection and try again.";
  }

  switch (code) {
    case "invalid_credentials":
      return "The email or password is incorrect. Check both and try again.";
    case "email_not_confirmed":
      return "Confirm your email before signing in. Check your inbox for the confirmation link.";
    case "user_already_exists":
      return "An account already uses this email. Try signing in instead.";
    case "weak_password":
      return "Choose a stronger password with at least 8 characters.";
    case "over_email_send_rate_limit":
      return "Too many emails were requested. Wait a little before trying again.";
    case "email_provider_disabled":
      return "Email sign-in is unavailable. Ask your Owls Nest administrator to enable it.";
    case "same_password":
      return "Choose a new password that is different from your current one.";
    case "session_not_found":
      return "This reset link is invalid or has expired. Request a new one.";
    default:
      return fallback || "We couldn't complete that request. Try again.";
  }
}
