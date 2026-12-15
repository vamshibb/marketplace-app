import { prisma } from "../prisma/client";

export const findUserBlock = (
  blockerId: string,
  blockedUserId: string
) => {
  return prisma.userBlock.findUnique({
    where: {
      blockerId_blockedUserId: {
        blockerId,
        blockedUserId,
      },
    },
  });
};

export const createUserBlock = (
  blockerId: string,
  blockedUserId: string
) => {
  return prisma.userBlock.create({
    data: {
      blockerId,
      blockedUserId,
    },
  });
};

export const deleteUserBlock = (
  blockerId: string,
  blockedUserId: string
) => {
  return prisma.userBlock.delete({
    where: {
      blockerId_blockedUserId: {
        blockerId,
        blockedUserId,
      },
    },
  });
};

export const findBlockBetweenUsers = (
  firstUserId: string,
  secondUserId: string
) => {
  return prisma.userBlock.findFirst({
    where: {
      OR: [
        {
          blockerId: firstUserId,
          blockedUserId: secondUserId,
        },
        {
          blockerId: secondUserId,
          blockedUserId: firstUserId,
        },
      ],
    },
    select: {
      id: true,
      blockerId: true,
      blockedUserId: true,
    },
  });
};
