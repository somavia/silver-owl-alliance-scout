import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  onAuthStateChange: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getUser: authMocks.getUser,
      onAuthStateChange: authMocks.onAuthStateChange,
    },
  },
}));

import { routeTree } from "@/routeTree.gen";

describe("authenticated routing", () => {
  it("redirects a signed-out visitor from the protected workspace to sign in", async () => {
    authMocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    authMocks.onAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    });
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
      history: createMemoryHistory({ initialEntries: ["/dashboard"] }),
    });

    await router.load();

    expect(authMocks.getUser).toHaveBeenCalled();
    expect(router.state.location.pathname).toBe("/auth");
  });
});
