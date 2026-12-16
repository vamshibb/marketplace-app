import type {
  UserAccountStatus,
  UserRole,
} from "../generated/prisma";

export type UserSummary = {
  id: string;
  email: string;
  displayName: string | null;
  role: UserRole;
  status: UserAccountStatus;
};

export const toUserSummary = (user: UserSummary) => ({
  id: user.id,
  email: user.email,
  displayName: user.displayName,
  role: user.role,
  status: user.status,
});

export type PublicUserSummary = {
  id: string;
  displayName: string | null;
};