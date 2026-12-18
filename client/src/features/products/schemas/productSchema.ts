import { z } from "zod";

export const productSchema = z.object({
  listingType: z.enum(["SALE", "RENT"]),
  quantityAvailable: z.number({ error: "Quantity available is required" }).int("Quantity must be a whole number").min(1, "Quantity must be at least 1"),
  minRentalDays: z.number().int("Minimum days must be a whole number").min(1, "Minimum days must be at least 1").nullable().optional(),
  maxRentalDays: z.number().int("Maximum days must be a whole number").min(1, "Maximum days must be at least 1").nullable().optional(),
  rentalDepositUnitAmount: z
    .number({ error: "Security deposit must be a number" })
    .nonnegative("Security deposit must be zero or greater")
    .nullable()
    .optional(), title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .min(3, "Title must be at least 3 characters"),
  description: z
    .string()
    .trim()
    .min(1, "Description is required")
    .min(10, "Description must be at least 10 characters"),
  price: z.number({
    error: "Price is required",
  })
    .positive("Price must be a positive number"),
  categoryId: z.string().trim().min(1, "Category ID is required"),
  city: z.string().trim().min(1, "City is required").max(100, "City must be 100 characters or fewer"),
  region: z.string().trim().min(1, "Region / Province / State is required").max(100, "Region must be 100 characters or fewer"),
  country: z.string().trim().min(1, "Country is required").max(100, "Country must be 100 characters or fewer"),
  postalCode: z.string().trim().max(20, "Postal code must be 20 characters or fewer").nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
}).superRefine((values, context) => {
  if (values.listingType === "RENT" && values.minRentalDays != null && values.maxRentalDays != null && values.maxRentalDays < values.minRentalDays) {
    context.addIssue({ code: "custom", path: ["maxRentalDays"], message: "Maximum rental days must be at least the minimum" });
  }
});

export type ProductFormValues = z.infer<typeof productSchema>;
