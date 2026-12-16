import { Router } from "express";
import { updateUserStatus } from "../controllers/adminUser.controller";
import { adminMiddleware } from "../middleware/adminMiddleware";
import { authMiddleware } from "../middleware/authMiddleware";
import { validate } from "../middleware/validationMiddleware";
import { updateUserStatusSchema } from "../validators/adminUserValidators";
import { userIdParamSchema } from "../validators/commonValidators";

const router = Router();

router.patch(
  "/:userId/status",
  authMiddleware,
  adminMiddleware,
  validate(userIdParamSchema, "params"),
  validate(updateUserStatusSchema),
  updateUserStatus
);

export default router;
