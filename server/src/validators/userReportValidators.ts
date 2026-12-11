import { z } from "zod";

export const createUserReportSchema = z.object({
  reportedUserId: z.string().min(1),
  reason: z.enum([
    "HARASSMENT",
    "FRAUD",
    "SPAM",
    "INAPPROPRIATE_CONTENT",
    "OTHER",
  ]),
  details: z.string().trim().max(1000).optional(),
});

export const reviewUserReportSchema = z.object({
  status: z.enum([
    "RESOLVED",
    "DISMISSED",
  ]),
  resolutionNote: z.string().trim().max(1000).optional(),
});
