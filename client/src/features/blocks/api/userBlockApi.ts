import { api } from "../../../shared/api/axios";
import type { ApiResponse } from "../../../shared/types/api";
import type {
  UnblockUserResult,
  UserBlock,
  UserBlockStatus,
} from "../types";

export const blockUser = async (
  userId: string,
): Promise<UserBlock> => {
  const response = await api.post<ApiResponse<UserBlock>>(
    `/user-blocks/${encodeURIComponent(userId)}`,
  );

  return response.data.data;
};

export const unblockUser = async (
  userId: string,
): Promise<UnblockUserResult> => {
  const response = await api.delete<ApiResponse<UnblockUserResult>>(
    `/user-blocks/${encodeURIComponent(userId)}`,
  );

  return response.data.data;
};

export const getUserBlockStatus = async (
  userId: string,
  signal?: AbortSignal,
): Promise<UserBlockStatus> => {
  const response = await api.get<ApiResponse<UserBlockStatus>>(
    `/user-blocks/${encodeURIComponent(userId)}`,
    { signal },
  );

  return response.data.data;
};