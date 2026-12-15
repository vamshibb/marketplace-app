import { z } from "zod";

export const userBlockParamSchema = z.object({
  userId: z.string().min(1),
});