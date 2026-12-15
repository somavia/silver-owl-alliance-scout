import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";

import { accountQueryOptions } from "@/lib/auth";

const authenticatedRoute = getRouteApi("/_authenticated");

/** The signed-in user's protected profile and role. Routes preload it in their loader. */
export function useAccount() {
  const { authUser } = authenticatedRoute.useRouteContext();
  const { data: account } = useSuspenseQuery(accountQueryOptions(authUser.id));

  return { authUser, account, isCoach: account.roles.includes("coach") };
}
