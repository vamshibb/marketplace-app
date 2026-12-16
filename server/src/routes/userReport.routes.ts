import { Router } from "express";

import { createUserReport, getPendingUserReports,reviewUserReport } from "../controllers/userReport.controller";
import { authMiddleware } from "../middleware/authMiddleware";
import { activeAccountMiddleware } from "../middleware/activeAccountMiddleware";
import { adminMiddleware } from "../middleware/adminMiddleware";
const router = Router();

router.post(
  "/",
  authMiddleware,
  activeAccountMiddleware,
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
