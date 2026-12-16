import type { Prisma } from "../generated/prisma";

export const userSummarySelect = {
  id: true,
  email: true,
  displayName: true,
  role: true,
  status: true,
} satisfies Prisma.UserSelect;

export const publicUserSelect = {
  id: true,
  displayName: true,
} satisfies Prisma.UserSelect;