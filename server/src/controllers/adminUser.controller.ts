import type { NextFunction, Response } from "express";
import type { AuthRequest } from "../middleware/authMiddleware";
import * as adminUserService from "../services/adminUser.service";
import { successResponse } from "../utils/apiResponse";

export const updateUserStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = await adminUserService.updateUserStatus(
      req.user!.id,
      req.params.userId,
      req.body.status
    );
    return res.json(successResponse(user));
  } catch (error) {
    next(error);
  }
};
