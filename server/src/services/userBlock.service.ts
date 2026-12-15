import { AppError } from "../errors/AppError";
import * as authRepository from "../repositories/auth.repository";
import * as userBlockRepository from "../repositories/userBlock.repository";

export const blockUser = async (
  blockerId: string,
  blockedUserId: string
) => {
  if (blockerId === blockedUserId) {
    throw new AppError("You cannot block yourself.", 400);
  }

  const blockedUser = await authRepository.findUserById(
    blockedUserId
  );

  if (!blockedUser) {
    throw new AppError("User not found.", 404);
  }

  const existingBlock =
    await userBlockRepository.findUserBlock(
      blockerId,
      blockedUserId
    );

  if (existingBlock) {
    throw new AppError(
      "This user is already blocked.",
      409
    );
  }

  return userBlockRepository.createUserBlock(
    blockerId,
    blockedUserId
  );
};

export const unblockUser = async (
  blockerId: string,
  blockedUserId: string
) => {
  if (blockerId === blockedUserId) {
    throw new AppError("You cannot unblock yourself.", 400);
  }

  const existingBlock =
    await userBlockRepository.findUserBlock(
      blockerId,
      blockedUserId
    );

  if (!existingBlock) {
    throw new AppError(
      "This user is not blocked.",
      404
    );
  }

  await userBlockRepository.deleteUserBlock(
    blockerId,
    blockedUserId
  );

  return {
    blockedUserId,
  };
};