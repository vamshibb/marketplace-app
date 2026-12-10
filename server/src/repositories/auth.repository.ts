import { userSummarySelect } from "./user.select";
import { Prisma, UserRole} from "../generated/prisma";
import { prisma } from "../prisma/client";

export const findUserByEmail = (
  email: string
) => {
  return prisma.user.findUnique({
    where: { email },
  });
};

export const findUserById = (
  id: string
) => {
  return prisma.user.findUnique({
    where: { id },
    select: userSummarySelect,
  });
};

export const createUser = (
  data: Prisma.UserCreateInput
) => {
  return prisma.user.create({
    data,
  });
};

export const findAdminUserIds = () => {
  return prisma.user.findMany({
    where: {
      role: UserRole.ADMIN,
    },
    select: {
      id: true,
    },
  });
};

export const updateUserProfile = (
  id: string,
  displayName: string
) => {
  return prisma.user.update({
    where: { id },
    data: { displayName },
    select: userSummarySelect,
  });
};