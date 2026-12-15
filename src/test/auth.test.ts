import { beforeEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({
  signUp: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signUp: authMocks.signUp,
      resetPasswordForEmail: authMocks.resetPasswordForEmail,
      updateUser: authMocks.updateUser,
    },
  },
}));

import {
  getAuthErrorMessage,
  registerWithEmail,
  sendPasswordReset,
  updatePassword,
} from "@/lib/auth";

describe("authentication contracts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers through Supabase with only display-name metadata and no selected role", async () => {
    authMocks.signUp.mockResolvedValue({ data: { session: null }, error: null });

    const result = await registerWithEmail("  Jordan  ", "jordan@example.com", "password123");

    expect(result).toBe("confirm-email");
    expect(authMocks.signUp).toHaveBeenCalledWith({
      email: "jordan@example.com",
      password: "password123",
      options: {
        data: { display_name: "Jordan" },
        emailRedirectTo: window.location.origin,
      },
    });
    const payload = authMocks.signUp.mock.calls[0]?.[0];
    expect(payload?.options.data).not.toHaveProperty("role");
  });

  it("returns the confirmation state when registration creates no session", async () => {
    authMocks.signUp.mockResolvedValue({ data: { session: null }, error: null });

    await expect(registerWithEmail("", "scout@example.com", "password123")).resolves.toBe(
      "confirm-email",
    );
  });

  it("sends recovery links to the public reset-password page", async () => {
    authMocks.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });

    await sendPasswordReset("scout@example.com");

    expect(authMocks.resetPasswordForEmail).toHaveBeenCalledWith("scout@example.com", {
      redirectTo: `${window.location.origin}/reset-password`,
    });
  });

  it("updates a recovered password without sending the current password", async () => {
    authMocks.updateUser.mockResolvedValue({ data: {}, error: null });

    await updatePassword("replacement-password");

    expect(authMocks.updateUser).toHaveBeenCalledWith({ password: "replacement-password" });
    const payload = authMocks.updateUser.mock.calls[0]?.[0];
    expect(payload).not.toHaveProperty("current_password");
  });

  it("explains invalid sign-in credentials without exposing backend details", () => {
    expect(getAuthErrorMessage({ code: "invalid_credentials" })).toBe(
      "The email or password is incorrect. Check both and try again.",
    );
  });
});
