import { Router } from "express";

import * as paymentController from "../controllers/payment.controller";
import { authMiddleware } from "../middleware/authMiddleware";
import { activeAccountMiddleware } from "../middleware/activeAccountMiddleware";

const router = Router();

router.post(
    "/orders/:orderId/payments/authorize",
    authMiddleware,
  activeAccountMiddleware,
    paymentController.authorizeOrderPayment
);

router.post(
    "/orders/:orderId/payments/deposit/authorize",
    authMiddleware,
  activeAccountMiddleware,
    paymentController.authorizeRentalDeposit
);

router.post(
    "/orders/:orderId/payments/sync",
    authMiddleware,
  activeAccountMiddleware,
    paymentController.syncOrderPaymentStatus
);

router.post(
    "/payments/webhooks/:provider",
    paymentController.handleWebhook
);

export default router;
