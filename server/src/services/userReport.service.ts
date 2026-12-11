import { UserReportReason } from "../generated/prisma";
import { AppError } from "../errors/AppError";
import * as authRepository from "../repositories/auth.repository";
import * as userReportRepository from "../repositories/userReport.repository";
import { publishAdminUserReportsChanged } from "../utils/userRealtimePublisher";

const notifyAdminUserReportsChanged = async (): Promise<void> => {
  try {
    const admins = await authRepository.findAdminUserIds();
    publishAdminUserReportsChanged(admins.map((admin) => admin.id));
  } catch {
    // Realtime invalidation must never fail a successful report mutation.
  }
};

export const createUserReport = async (
  reporterId: string,
  reportedUserId: string,
  reason: UserReportReason,
  details?: string
) => {
  if (reporterId === reportedUserId) {
    throw new AppError("You cannot report yourself.", 400);
  }

  const reportedUser = await authRepository.findUserById(
    reportedUserId
  );

  if (!reportedUser) {
    throw new AppError("User not found.", 404);
  }

  const existingReport =
    await userReportRepository.findPendingUserReport(
      reporterId,
      reportedUserId
    );

  if (existingReport) {
    throw new AppError(
      "You already have a pending report for this user.",
      409
    );
  }

  const report = await userReportRepository.createUserReport(
    reporterId,
    reportedUserId,
    reason,
    details
  );

  void notifyAdminUserReportsChanged();
  return report;
};

export const getPendingUserReports = async () => {
  return userReportRepository.findPendingUserReports();
};

export const reviewUserReport = async (
  reportId: string,
  reviewedById: string,
  status: "RESOLVED" | "DISMISSED",
  resolutionNote?: string
) => {
  const result =
    await userReportRepository.reviewPendingUserReport(
      reportId,
      reviewedById,
      status,
      resolutionNote
    );

  if (result.count === 0) {
    throw new AppError(
      "User report was not found or has already been reviewed.",
      409
    );
  }

  void notifyAdminUserReportsChanged();

  return {
    id: reportId,
    status,
  };
};
