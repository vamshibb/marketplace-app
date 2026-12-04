import { Router } from "express";

import * as rentalDisputeController from "../controllers/rentalDispute.controller";
import { adminMiddleware } from "../middleware/adminMiddleware";
import { authMiddleware } from "../middleware/authMiddleware";

const router = Router();

router.get(
  "/rental-disputes",
  authMiddleware,
  adminMiddleware,
  rentalDisputeController.listActiveDisputes
);

router.post(
    "/rental-disputes/:disputeId/resolve",
    authMiddleware,
    adminMiddleware,
    rentalDisputeController.resolveDispute
);

export default router;
