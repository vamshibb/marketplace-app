export type UserReportReason =
  | "HARASSMENT"
  | "FRAUD"
  | "SPAM"
  | "INAPPROPRIATE_CONTENT"
  | "OTHER";

export interface CreateUserReportRequest {
  reportedUserId: string;
  reason: UserReportReason;
  details?: string;
}

export interface UserReport {
  id: string;
  reporterId: string;
  reportedUserId: string;
  reason: UserReportReason;
  details: string | null;
  status: "PENDING" | "RESOLVED" | "DISMISSED";
  createdAt: string;
  updatedAt: string;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  displayName: string | null;
  role: "USER" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED";
}

export interface AdminUserReport {
  id: string;
  reason: UserReportReason;
  details: string | null;
  status: "PENDING";
  createdAt: string;
  reporter: AdminUserSummary;
  reportedUser: AdminUserSummary;
}

export type UserReportReviewStatus =
  | "RESOLVED"
  | "DISMISSED";

export interface ReviewUserReportRequest {
  status: UserReportReviewStatus;
  resolutionNote?: string;
}
