import { useMutation } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import toast from "react-hot-toast";

import { createUserReport } from "../api/userReportApi";

export const useCreateUserReportMutation = () => {
  return useMutation({
    mutationFn: createUserReport,

    onSuccess: () => {
      toast.success("Report submitted.");
    },

    onError: (error) => {
      const message: unknown = isAxiosError(error)
        ? error.response?.data?.message
        : undefined;

      toast.error(
        typeof message === "string"
          ? message
          : error instanceof Error
            ? error.message
            : "Unable to submit report.",
      );
    },
  });
};