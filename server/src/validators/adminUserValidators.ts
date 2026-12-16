import { z } from "zod";
import { UserAccountStatus } from "../generated/prisma";

export const updateUserStatusSchema = z.strictObject({
  status: z.enum(UserAccountStatus),
});
