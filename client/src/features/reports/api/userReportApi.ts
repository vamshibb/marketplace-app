import { api } from "../../../shared/api/axios";
import type { ApiResponse } from "../../../shared/types/api";
import type {
  AdminUserReport,
  AdminUserSummary,
  CreateUserReportRequest,
  ReviewUserReportRequest,
  UserReport,
} from "../types";

export const updateAdminUserStatus = async (
  userId: string,
  status: AdminUserSummary["status"],
): Promise<AdminUserSummary> => {
  const response = await api.patch<ApiResponse<AdminUserSummary>>(
    `/admin/users/${encodeURIComponent(userId)}/status`,
    { status },
  );

  return response.data.data;
};

export const createUserReport = async (
  request: CreateUserReportRequest,
): Promise<UserReport> => {
  const response = await api.post<ApiResponse<UserReport>>(
    "/user-reports",
    request,
  );

  return response.data.data;
};

export const getPendingUserReports = async (
  signal?: AbortSignal,
): Promise<AdminUserReport[]> => {
  const response = await api.get<ApiResponse<AdminUserReport[]>>(
    "/user-reports",
    { signal },
  );

  return response.data.data;
};

export const reviewUserReport = async (
  reportId: string,
  request: ReviewUserReportRequest,
): Promise<{ id: string; status: "RESOLVED" | "DISMISSED" }> => {
  const response = await api.patch<
    ApiResponse<{ id: string; status: "RESOLVED" | "DISMISSED" }>
  >(
    `/user-reports/${encodeURIComponent(reportId)}`,
    request,
  );

  return response.data.data;
};
