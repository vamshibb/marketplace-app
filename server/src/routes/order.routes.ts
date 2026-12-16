import { Router } from "express";
import * as rentalDisputeController from "../controllers/rentalDispute.controller";

import * as orderController from "../controllers/order.controller";
import { authMiddleware } from "../middleware/authMiddleware";
import { activeAccountMiddleware } from "../middleware/activeAccountMiddleware";
import { validate } from "../middleware/validationMiddleware";
import {
  createOrderBodySchema,
  orderParamsSchema,
  productOrderParamsSchema,
} from "../validators/order.validator";

import { createReview, getOrderReviewStatus } from "../controllers/review.controller";
import { createReview as createUserReview } from "../controllers/userReview.controller";
import { createReviewSchema } from "../validators/reviewValidators";

const router = Router();

router.get("/orders/:orderId/reviews/status", authMiddleware,
  validate(orderParamsSchema, "params"), getOrderReviewStatus);

router.post("/orders/:orderId/reviews/product", authMiddleware,
  activeAccountMiddleware,
  validate(orderParamsSchema, "params"), validate(createReviewSchema), createReview);
router.post("/orders/:orderId/reviews/user", authMiddleware,
  activeAccountMiddleware,
  validate(orderParamsSchema, "params"), validate(createReviewSchema), createUserReview);


router.post(
  "/orders/products/:productId",
  authMiddleware,
  activeAccountMiddleware,
  validate(productOrderParamsSchema, "params"),
  validate(createOrderBodySchema, "body"),
  orderController.createOrder
);

router.get(
  "/orders/buyer",
  authMiddleware,
  orderController.getBuyerOrders
);

router.get(
  "/orders/seller",
  authMiddleware,
  orderController.getSellerOrders
);

router.get(
  "/orders/:orderId",
  authMiddleware,
  validate(orderParamsSchema, "params"),
  orderController.getOrder
);

router.patch(
  "/orders/:orderId/accept",
  authMiddleware,
  activeAccountMiddleware,
  validate(orderParamsSchema, "params"),
  orderController.acceptOrder
);

router.patch(
  "/orders/:orderId/reject",
  authMiddleware,
  activeAccountMiddleware,
  validate(orderParamsSchema, "params"),
  orderController.rejectOrder
);

router.patch(
  "/orders/:orderId/cancel",
  authMiddleware,
  activeAccountMiddleware,
  validate(orderParamsSchema, "params"),
  orderController.cancelOrder
);

router.patch(
  "/orders/:orderId/complete",
  authMiddleware,
  activeAccountMiddleware,
  validate(orderParamsSchema, "params"),
  orderController.completeOrder
);

router.patch(
  "/orders/:orderId/start",
  authMiddleware,
  activeAccountMiddleware,
  validate(orderParamsSchema, "params"),
  orderController.startRental
);

router.patch(
  "/orders/:orderId/return",
  authMiddleware,
  activeAccountMiddleware,
  validate(orderParamsSchema, "params"),
  orderController.returnRental
);

router.patch(
  "/orders/:orderId/confirm-return",
  authMiddleware,
  activeAccountMiddleware,
  validate(orderParamsSchema, "params"),
  orderController.confirmRentalReturn
);

router.post(
  "/orders/:orderId/dispute",
  authMiddleware,
  activeAccountMiddleware,
  validate(orderParamsSchema, "params"),
  rentalDisputeController.openDispute
);

router.get(
  "/orders/:orderId/dispute",
  authMiddleware,
  validate(orderParamsSchema, "params"),
  rentalDisputeController.getDispute
);

router.patch(
  "/orders/:orderId/dispute/cancel",
  authMiddleware,
  activeAccountMiddleware,
  validate(orderParamsSchema, "params"),
  rentalDisputeController.cancelDispute
);

export default router;
