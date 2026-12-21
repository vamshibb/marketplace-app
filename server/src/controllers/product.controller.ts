import { NextFunction, Request, Response, } from "express";
import { AuthRequest } from "../middleware/authMiddleware";
import * as productService
  from "../services/product.service";
import { successResponse } from "../utils/apiResponse";
import { buildPagination } from "../utils/pagination";
import "multer";

export const createProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {

  try {
    const {
      title,
      description,
      price,
      categoryId,
      listingType,
      quantityAvailable,
      minRentalDays,
      maxRentalDays,
      rentalDepositUnitAmount,
      city,
      region,
      country,
      postalCode,
      latitude,
      longitude,
    } = req.body;

    const product = await productService.createProduct({
      title,
      description,
      price: Number(price),
      categoryId,
      sellerId: req.user!.id,
      listingType,
      quantityAvailable,
      minRentalDays,
      maxRentalDays,
      rentalDepositUnitAmount,
      city,
      region,
      country,
      postalCode,
      latitude,
      longitude,
    });

    return res
      .status(201)
      .json(
        successResponse(
          product,
          "Product created successfully"
        )
      );
  } catch (error) {

    next(error);
  }
};

const getProductFilters = (req: Request) => {
  const page = Number(
    req.query.page ?? 1
  );

  const limit = Number(
    req.query.limit ?? 10
  );
  const search =
    req.query.search?.toString().trim();
  const categoryId =
    req.query.categoryId?.toString().trim();
  const city = req.query.city?.toString().trim();
  const region = req.query.region?.toString().trim();
  const country = req.query.country?.toString().trim();
  const latitude = req.query.latitude !== undefined
    ? Number(req.query.latitude)
    : undefined;
  const longitude = req.query.longitude !== undefined
    ? Number(req.query.longitude)
    : undefined;
  const radiusKm = req.query.radiusKm !== undefined
    ? Number(req.query.radiusKm)
    : undefined;
  const availableFrom = req.query.availableFrom?.toString();
  const availableTo = req.query.availableTo?.toString();
  const minPrice = req.query.minPrice !== undefined
    ? Number(req.query.minPrice)
    : undefined;
  const maxPrice = req.query.maxPrice !== undefined
    ? Number(req.query.maxPrice)
    : undefined;
  const sort = req.query.sort?.toString();

  const filters = {
    page,
    limit,
    search,
    categoryId,
    city,
    region,
    country,
    latitude,
    longitude,
    radiusKm,
    availableFrom,
    availableTo,
    minPrice,
    maxPrice,
    sort,
  };
  return filters;
};

export const getProducts = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const filters = getProductFilters(req);
    const { page, limit } = filters;

    const {
      products,
      total,
    } =
      await productService.getAllProducts(
        filters
      );

    res.json({
      success: true,
      data: products,
      pagination: buildPagination(
        page,
        limit,
        total
      ),
    });
  } catch (error) {
    next(error);
  }
};

export const getMyProducts = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const filters = getProductFilters(req);
    const { products, total } = await productService.getMyProducts(req.user!.id, filters);
    res.json({
      ...successResponse(products),
      pagination: buildPagination(filters.page, filters.limit, total),
    });
  } catch (error) {
    next(error);
  }
};

export const getProductById = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const product =
      await productService.findProductById(
        req.params.id
      );

    res.json(successResponse(product));
  } catch (error) {
    next(error);
  }
};

export const updateProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const updatedProduct =
      await productService.updateProduct(
        req.params.id,
        req.body,
        req.user!.id
      );

    res.json(
      successResponse(
        updatedProduct,
        "Product updated successfully"
      )
    );
  } catch (error) {
    next(error);
  }
};

export const deleteProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    await productService.deleteProduct(
      req.params.id,
      req.user!.id
    );

    res.json(
      successResponse(
        null,
        "Product deleted successfully"
      )
    );
  } catch (error) {
    next(error);
  }
};


