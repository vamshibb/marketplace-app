import { z } from "zod";
import { dateOnly } from "./availability.validator";

const productFields =
  z.object({
    title: z.string().min(3),
    description: z.string().min(5),
    price: z.coerce.number().positive(),
    city: z.string().trim().min(1).max(100),
    region: z.string().trim().min(1).max(100),
    country: z.string().trim().min(1).max(100),
    postalCode: z.string().trim().max(20).nullable().optional(),
    latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
    longitude: z.coerce.number().min(-180).max(180).nullable().optional(),

    rentalDepositUnitAmount:
      z.coerce
        .number()
        .nonnegative()
        .nullable()
        .optional(),

    categoryId: z.string().optional(),
    listingType: z.enum(["SALE", "RENT"]).optional(),
    quantityAvailable:
      z.coerce.number().int().min(1).optional(),
    minRentalDays:
      z.coerce
        .number()
        .int()
        .min(1)
        .nullable()
        .optional(),
    maxRentalDays:
      z.coerce
        .number()
        .int()
        .min(1)
        .nullable()
        .optional(),
  });

export const rentalSettingsSchema = z.object({
  listingType: z.enum(["SALE", "RENT"]),
  minRentalDays: z.number().int().min(1).nullable().optional(),
  maxRentalDays: z.number().int().min(1).nullable().optional(),
}).refine(value => value.listingType !== "RENT" || value.minRentalDays == null ||
  value.maxRentalDays == null || value.maxRentalDays >= value.minRentalDays, {
  message: "maxRentalDays cannot be less than minRentalDays", path: ["maxRentalDays"],
});
export const createProductSchema = productFields.refine(value => rentalSettingsSchema.safeParse({
  ...value, listingType: value.listingType ?? "SALE",
}).success, { message: "maxRentalDays cannot be less than minRentalDays", path: ["maxRentalDays"] });
// Full merged settings are checked in the service for partial updates.
export const updateProductSchema = productFields.partial();

export const getProductsQuerySchema = z.object({
  search: z.string().trim().min(1).optional(),
  categoryId: z.string().trim().min(1).optional(),
  city: z.string().trim().min(1).max(100).optional(),
  region: z.string().trim().min(1).max(100).optional(),
  country: z.string().trim().min(1).max(100).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().positive().max(200).optional(),
  availableFrom: dateOnly.optional(),
  availableTo: dateOnly.optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  sort: z.enum([
    "newest",
    "oldest",
    "price_asc",
    "price_desc",
  ]).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().optional(),
}).strict().refine(
  ({ minPrice, maxPrice }) =>
    minPrice === undefined ||
    maxPrice === undefined ||
    minPrice <= maxPrice,
  {
    message: "minPrice must be less than or equal to maxPrice",
    path: ["maxPrice"],
  }
).refine(
  ({ latitude, longitude, radiusKm }) =>
    [latitude, longitude, radiusKm].every(value => value === undefined) ||
    [latitude, longitude, radiusKm].every(value => value !== undefined),
  {
    message: "latitude, longitude, and radiusKm must be provided together",
    path: ["radiusKm"],
  }
).refine(
  ({ availableFrom, availableTo }) =>
    (availableFrom === undefined && availableTo === undefined) ||
    (availableFrom !== undefined && availableTo !== undefined),
  {
    message: "availableFrom and availableTo must be provided together",
    path: ["availableTo"],
  }
).refine(
  ({ availableFrom, availableTo }) =>
    availableFrom === undefined || availableTo === undefined ||
    availableTo > availableFrom,
  {
    message: "availableTo must be after availableFrom",
    path: ["availableTo"],
  }
);
