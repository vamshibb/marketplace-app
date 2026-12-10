import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { updateCurrentUser } from "../api/authApi";
import { authQueryKeys } from "../queryKeys";

export const useUpdateProfileMutation = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: updateCurrentUser,

    onSuccess: (user) => {
      client.setQueryData(
        authQueryKeys.currentUser(),
        user,
      );

      toast.success("Profile updated.");
    },

    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to update profile.",
      );
    },
  });
};