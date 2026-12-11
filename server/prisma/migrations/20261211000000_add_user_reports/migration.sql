CREATE TYPE "UserReportReason" AS ENUM (
  'HARASSMENT',
  'FRAUD',
  'SPAM',
  'INAPPROPRIATE_CONTENT',
  'OTHER'
);

CREATE TYPE "UserReportStatus" AS ENUM (
  'PENDING',
  'RESOLVED',
  'DISMISSED'
);

CREATE TABLE "UserReport" (
  "id" TEXT NOT NULL,
  "reporterId" TEXT NOT NULL,
  "reportedUserId" TEXT NOT NULL,
  "reason" "UserReportReason" NOT NULL,
  "details" TEXT,
  "status" "UserReportStatus" NOT NULL DEFAULT 'PENDING',
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "resolutionNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "UserReport_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "UserReport_reporterId_idx"
ON "UserReport"("reporterId");

CREATE INDEX "UserReport_reportedUserId_idx"
ON "UserReport"("reportedUserId");

CREATE INDEX "UserReport_status_createdAt_idx"
ON "UserReport"("status", "createdAt");

ALTER TABLE "UserReport"
ADD CONSTRAINT "UserReport_reporterId_fkey"
FOREIGN KEY ("reporterId")
REFERENCES "User"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;

ALTER TABLE "UserReport"
ADD CONSTRAINT "UserReport_reportedUserId_fkey"
FOREIGN KEY ("reportedUserId")
REFERENCES "User"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;

ALTER TABLE "UserReport"
ADD CONSTRAINT "UserReport_reviewedById_fkey"
FOREIGN KEY ("reviewedById")
REFERENCES "User"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;