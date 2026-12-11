import { api } from "../../../shared/api/axios";
import type { ApiResponse } from "../../../shared/types/api";
import type {
  CreateUserReportRequest,
  UserReport,
} from "../types";

export const createUserReport = async (
  request: CreateUserReportRequest,
): Promise<UserReport> => {
  const response = await api.post<ApiResponse<UserReport>>(
    "/user-reports",
    request,
  );

  return response.data.data;
};