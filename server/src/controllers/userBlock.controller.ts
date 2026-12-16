import {
  NextFunction,
  Response,
} from "express";

import { AuthRequest } from "../middleware/authMiddleware";
import * as userBlockService from "../services/userBlock.service";
import { successResponse } from "../utils/apiResponse";

export const blockUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const result = await userBlockService.blockUser(
      req.user!.id,
      req.params.userId
    );

    return res.status(201).json(
      successResponse(
        result,
        "User blocked successfully"
      )
    );
  } catch (error) {
    next(error);
  }
};

export const unblockUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const result = await userBlockService.unblockUser(
      req.user!.id,
      req.params.userId
    );

    return res.json(
      successResponse(
        result,
        "User unblocked successfully"
      )
    );
  } catch (error) {
    next(error);
  }
};

export const getUserBlockStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const result =
      await userBlockService.getUserBlockStatus(
        req.user!.id,
        req.params.userId
      );

    return res.json(
      successResponse(result)
    );
  } catch (error) {
    next(error);
  }
};
