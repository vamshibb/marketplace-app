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