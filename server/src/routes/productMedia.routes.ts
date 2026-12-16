import { Router } from "express";

import {
  deleteProductMedia,
  getProductMedia,
  reorderProductMedia,
  uploadMedia,
} from "../controllers/productMedia.controller";
import {
  MEDIA_FIELD_NAME,
  MEDIA_LIMITS,
} from "../constants/media.constants";
import { authMiddleware } from "../middleware/authMiddleware";
import { activeAccountMiddleware } from "../middleware/activeAccountMiddleware";
import { upload } from "../middleware/upload.middleware";
import { validate } from "../middleware/validationMiddleware";
import { reorderProductMediaSchema, validateProductMedia } from "../validators/productMedia.validator";
import {
  mediaIdParamSchema,
  productIdParamSchema,
} from "../validators/commonValidators";

const router = Router();

router.get(
  "/:productId/media",
  validate(productIdParamSchema, "params"),
  getProductMedia
);

router.post(
  "/:productId/media",
  authMiddleware,
  activeAccountMiddleware,
  validate(productIdParamSchema, "params"),
  upload.array(
    MEDIA_FIELD_NAME,
    MEDIA_LIMITS.MAX_FILES
  ),
  validateProductMedia,
  uploadMedia
);

router.delete(
  "/:productId/media/:mediaId",
  authMiddleware,
  activeAccountMiddleware,
  validate(productIdParamSchema, "params"),
  validate(mediaIdParamSchema, "params"),
  deleteProductMedia
);

router.patch(
  "/:productId/media/order",
  authMiddleware,
  activeAccountMiddleware,
  validate(productIdParamSchema, "params"),
  validate(reorderProductMediaSchema),
  reorderProductMedia
);

export default router;
