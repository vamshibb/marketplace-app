import { Router } from "express";

import { createUserReport, getPendingUserReports,reviewUserReport } from "../controllers/userReport.controller";
import { authMiddleware } from "../middleware/authMiddleware";
import { adminMiddleware } from "../middleware/adminMiddleware";
const router = Router();

router.post(
  "/",
  authMiddleware,
  createUserReport
);

router.get(
  "/",
  authMiddleware,
  adminMiddleware,
  getPendingUserReports
);

router.patch(
  "/:reportId",
  authMiddleware,
  adminMiddleware,
  reviewUserReport
);

export default router;