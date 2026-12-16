import { toUserSummary, type UserSummary } from "../dto/user.dto";
import { AppError } from "../errors/AppError";
import type { UserAccountStatus } from "../generated/prisma";
import * as adminUserRepository from "../repositories/adminUser.repository";
import { findUserById } from "../repositories/auth.repository";

export const updateUserStatus = async (
  adminId: string,
  userId: string,
  status: UserAccountStatus
): Promise<UserSummary> => {
  if (adminId === userId) {
    throw new AppError("You cannot change your own account status.", 400);
  }

  const updated = await adminUserRepository.updateNonAdminStatus(userId, status);
  if (updated) return toUserSummary(updated);

  if (!(await findUserById(userId))) {
    throw new AppError("User not found.", 404);
  }

  throw new AppError("You cannot change another admin's account status.", 403);
};
