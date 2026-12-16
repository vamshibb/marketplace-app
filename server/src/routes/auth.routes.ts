import { Router } from "express";

import {
  register,
  login,
  me,
  updateMe,
} from "../controllers/auth.controller";

import { authMiddleware } from "../middleware/authMiddleware";
import { activeAccountMiddleware } from "../middleware/activeAccountMiddleware";
import { validate } from "../middleware/validationMiddleware";
import { registerSchema, updateProfileSchema, } from "../validators/authValidators";

const router = Router();

router.post("/register", validate(registerSchema), register);
router.post("/login", login);
router.patch("/me", authMiddleware, activeAccountMiddleware, validate(updateProfileSchema), updateMe);
router.get("/test", (_, res) => {
  res.json({
    message: "auth routes working",
  });
});

router.get(
  "/me",
  authMiddleware,
  me
);

export default router;
