import {
  UserReportReason,
  UserReportStatus,
} from "../generated/prisma";
import { prisma } from "../prisma/client";
import { userSummarySelect } from "./user.select";

export const findPendingUserReport = (
  reporterId: string,
  reportedUserId: string
) => {
  return prisma.userReport.findFirst({
    where: {
      reporterId,
      reportedUserId,
      status: UserReportStatus.PENDING,
    },
    select: {
      id: true,
    },
  });
};

export const createUserReport = (
  reporterId: string,
  reportedUserId: string,
  reason: UserReportReason,
  details?: string
) => {
  return prisma.userReport.create({
    data: {
      reporterId,
      reportedUserId,
      reason,
      details: details?.trim() || null,
    },
  });
};

export const findPendingUserReports = () => {
  return prisma.userReport.findMany({
    where: {
      status: UserReportStatus.PENDING,
    },
    select: {
      id: true,
      reason: true,
      details: true,
      status: true,
      createdAt: true,
      reporter: {
        select: userSummarySelect,
      },
      reportedUser: {
        select: userSummarySelect,
      },
    },
    orderBy: {
      createdAt: "asc",
    },
  });
};

export const reviewPendingUserReport = (
  reportId: string,
  reviewedById: string,
  status: "RESOLVED" | "DISMISSED",
  resolutionNote?: string
) => {
  return prisma.userReport.updateMany({
    where: {
      id: reportId,
      status: UserReportStatus.PENDING,
    },
    data: {
      status,
      reviewedById,
      reviewedAt: new Date(),
      resolutionNote: resolutionNote?.trim() || null,
    },
  });
};