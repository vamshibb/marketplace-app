import {
  NextFunction,
  Request,
  Response,
} from "express";

import { AuthRequest } from "../middleware/authMiddleware";
import * as authService from "../services/auth.service";
import { successResponse } from "../utils/apiResponse";
import { updateProfileSchema } from "../validators/authValidators";

export const register = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { email, password, displayName } = req.body;
    const result = await authService.register(email, password, displayName);

    return res.status(201).json(
      successResponse(
        result,
        "Registration successful"
      )
    );
  } catch (error) {
    next(error);
  }
};

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login(email, password);

    return res.json(
      successResponse(
        result,
        "Login successful"
      )
    );
  } catch (error) {
    next(error);
  }
};

export const me = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = await authService.getCurrentUser(
      req.user!.id
    );

    return res.json(
      successResponse(
        user,
        "User retrieved successfully"
      )
    );
  } catch (error) {
    next(error);
  }
};

export const updateMe = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { displayName } = updateProfileSchema.parse(req.body);

    const user = await authService.updateCurrentUser(
      req.user!.id,
      displayName
    );

    return res.json(
      successResponse(
        user,
        "Profile updated successfully"
      )
    );
  } catch (error) {
    next(error);
  }
};