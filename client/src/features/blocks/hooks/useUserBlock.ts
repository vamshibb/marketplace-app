import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { isAxiosError } from "axios";
import toast from "react-hot-toast";

import {
  blockUser,
  getUserBlockStatus,
  unblockUser,
} from "../api/userBlockApi";
import type { UserBlockStatus } from "../types";

const userBlockKey = (userId: string) =>
  ["user-block", userId] as const;

export const useUserBlockStatusQuery = (
  userId: string,
  enabled = true,
) => {
  return useQuery({
    queryKey: userBlockKey(userId),
    queryFn: ({ signal }) =>
      getUserBlockStatus(userId, signal),
    enabled: Boolean(userId) && enabled,
    retry: false,
  });
};

export const useBlockUserMutation = (
  userId: string,
) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () => blockUser(userId),

    onSuccess: () => {
      client.setQueryData<UserBlockStatus>(
        userBlockKey(userId),
        (status) => status && { ...status, blockedByMe: true, messagingBlocked: true },
      );

      toast.success("User blocked.");
    },

    onError: (error) => {
      const message: unknown = isAxiosError(error)
        ? error.response?.data?.message
        : undefined;

      toast.error(
        typeof message === "string"
          ? message
          : "Unable to block user.",
      );
    },
  });
};

export const useUnblockUserMutation = (
  userId: string,
) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () => unblockUser(userId),

    onSuccess: () => {
      client.setQueryData<UserBlockStatus>(
        userBlockKey(userId),
        (status) => status && {
          ...status,
          blockedByMe: false,
          messagingBlocked: status.blockedMe,
        },
      );

      toast.success("User unblocked.");
    },

    onError: (error) => {
      const message: unknown = isAxiosError(error)
        ? error.response?.data?.message
        : undefined;

      toast.error(
        typeof message === "string"
          ? message
          : "Unable to unblock user.",
      );
    },
  });
};
