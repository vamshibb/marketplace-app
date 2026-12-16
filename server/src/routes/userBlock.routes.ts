import { Router } from "express";

import {
  blockUser,
  unblockUser,
  getUserBlockStatus,
} from "../controllers/userBlock.controller";
import { authMiddleware } from "../middleware/authMiddleware";
import { validate } from "../middleware/validationMiddleware";
import { userBlockParamSchema } from "../validators/userBlockValidators";

const router = Router();

router.post(
  "/:userId",
  authMiddleware,
  validate(userBlockParamSchema, "params"),
  blockUser
);

router.delete(
  "/:userId",
  authMiddleware,
  validate(userBlockParamSchema, "params"),
  unblockUser
);

router.get(
  "/:userId",
  authMiddleware,
  validate(userBlockParamSchema, "params"),
  getUserBlockStatus
);

export default router;