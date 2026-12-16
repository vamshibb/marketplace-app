import { useEffect } from "react";
import { subscribeToRealtimeEvents } from "../../../shared/realtime/realtimeEvents";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { isAxiosError } from "axios";
import toast from "react-hot-toast";

import {
  getPendingUserReports,
  reviewUserReport,
  updateAdminUserStatus,
} from "../api/userReportApi";
import type {
  AdminUserReport,
  AdminUserSummary,
  ReviewUserReportRequest,
} from "../types";

const adminUserReportsKey = ["user-reports", "admin", "pending"] as const;

export const useUpdateAdminUserStatusMutation = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, status }: {
      userId: string;
      status: AdminUserSummary["status"];
    }) => updateAdminUserStatus(userId, status),

    onSuccess: (user) => {
      client.setQueryData<AdminUserReport[]>(
        adminUserReportsKey,
        (current) => current?.map((report) =>
          report.reportedUser.id === user.id
            ? { ...report, reportedUser: { ...report.reportedUser, status: user.status } }
            : report,
        ),
      );
      toast.success(user.status === "SUSPENDED" ? "User suspended." : "User reactivated.");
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
            : "Unable to update user status.",
      );
    },
  });
};

export const useAdminUserReportsQuery = () => {
  const client = useQueryClient();

  useEffect(() => {
    const unsubscribe = subscribeToRealtimeEvents(
      (eventName) => {
        if (
          eventName !== "admin_user_reports_changed" &&
          eventName !== "connected"
        ) {
          return;
        }

        void client.invalidateQueries({
          queryKey: adminUserReportsKey,
          refetchType: "active",
        });
      }
    );

    return unsubscribe;
  }, [client]);

  return useQuery({
    queryKey: adminUserReportsKey,
    queryFn: ({ signal }) =>
      getPendingUserReports(signal),
    retry: false,
  });
};

export const useReviewUserReportMutation = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({
      reportId,
      request,
    }: {
      reportId: string;
      request: ReviewUserReportRequest;
    }) =>
      reviewUserReport(reportId, request),

    onSuccess: (result) => {
      client.setQueryData<AdminUserReport[]>(
        adminUserReportsKey,
        (current) =>
          current?.filter(
            (report) => report.id !== result.id,
          ) ?? [],
      );

      toast.success(
        result.status === "RESOLVED"
          ? "Report resolved."
          : "Report dismissed.",
      );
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
            : "Unable to review report.",
      );
    },
  });
};
