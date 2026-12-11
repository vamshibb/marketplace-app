import {
    NextFunction,
    Response,
} from "express";

import { AuthRequest } from "../middleware/authMiddleware";
import * as userReportService from "../services/userReport.service";
import { createUserReportSchema, reviewUserReportSchema } from "../validators/userReportValidators";
import { successResponse } from "../utils/apiResponse";

export const createUserReport = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
) => {
    try {
        const {
            reportedUserId,
            reason,
            details,
        } = createUserReportSchema.parse(req.body);

        const report = await userReportService.createUserReport(
            req.user!.id,
            reportedUserId,
            reason,
            details
        );

        return res.status(201).json(
            successResponse(
                report,
                "User report submitted successfully"
            )
        );
    } catch (error) {
        next(error);
    }
};

export const getPendingUserReports = async (
    _req: AuthRequest,
    res: Response,
    next: NextFunction
) => {
    try {
        const reports =
            await userReportService.getPendingUserReports();

        return res.json(
            successResponse(reports)
        );
    } catch (error) {
        next(error);
    }
};

export const reviewUserReport = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
) => {
    try {
        const {
            status,
            resolutionNote,
        } = reviewUserReportSchema.parse(req.body);

        const result = await userReportService.reviewUserReport(
            req.params.reportId,
            req.user!.id,
            status,
            resolutionNote
        );

        return res.json(
            successResponse(
                result,
                "User report reviewed successfully"
            )
        );
    } catch (error) {
        next(error);
    }
};
