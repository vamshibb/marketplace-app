import { UserRole, type UserAccountStatus } from "../generated/prisma";
import { prisma } from "../prisma/client";
import { userSummarySelect } from "./user.select";

export const updateNonAdminStatus = async (
  userId: string,
  status: UserAccountStatus
) => {
  // Check the role at write time so a concurrent promotion cannot bypass moderation rules.
  const [user] = await prisma.user.updateManyAndReturn({
    where: { id: userId, role: { not: UserRole.ADMIN } },
    data: { status },
    select: userSummarySelect,
  });

  return user ?? null;
};
