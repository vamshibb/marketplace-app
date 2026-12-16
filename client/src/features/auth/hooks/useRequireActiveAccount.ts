import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { authQueryKeys } from "../queryKeys";
import type { UserSummary } from "../types";
import { useCurrentUserQuery } from "./useCurrentUserQuery";

export const useRequireActiveAccount = (): (() => boolean) => {
  const queryClient = useQueryClient();
  const currentUser = useCurrentUserQuery();

  return () => {
    const user =
      queryClient.getQueryData<UserSummary>(
        authQueryKeys.currentUser(),
      ) ?? currentUser.data;

    if (!user) {
      toast("Please wait while your account is being verified.", {
        id: "account-status-loading",
      });
      return false;
    }

    if (user.status === "SUSPENDED") {
      toast(
        "Your account is suspended. Marketplace actions are unavailable.",
        {
          id: "account-suspended",
        },
      );
      return false;
    }

    return true;
  };
};