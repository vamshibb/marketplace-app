import { userSummarySelect } from "./user.select";
import { prisma } from "../prisma/client";
import { Prisma } from "../generated/prisma";
import { normalizeTransactionConflict } from "../utils/transactionConflict";
import {
  findRentalReservations,
  findAvailabilityBlocks,
  findOverlappingRentalReservationsForProducts,
  findOverlappingAvailabilityBlocksForProducts,
} from "./rentalInventory.repository";
import { haversineDistanceKm } from "../utils/haversineDistance";
import { calculateRentalAvailability } from "../utils/rentalAvailability";
import { rankProductsBySearchRelevance, tokenizeProductSearch } from "../utils/productSearchRelevance";
import { calculateNearbyBoundingBox } from "../utils/nearbyBoundingBox";

export const productSummaryInclude = {
  seller: {
    select: userSummarySelect,
  },
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  media: {
    orderBy: {
      sortOrder: "asc",
    },
  },
} satisfies Prisma.ProductInclude;

export interface ProductFilters {
  page: number;
  limit: number;
  search?: string;
  categoryId?: string;
  city?: string;
  region?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  radiusKm?: number;
  availableFrom?: string;
  availableTo?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
}

const nearbyCandidateWhere = (
  baseWhere: Prisma.ProductWhereInput,
  latitude: number,
  longitude: number,
  radiusKm: number
): Prisma.ProductWhereInput => {
  const bounds = calculateNearbyBoundingBox(latitude, longitude, radiusKm);
  const where: Prisma.ProductWhereInput = {
    ...baseWhere,
    latitude: {
      not: null,
      gte: bounds.latitudeMin,
      lte: bounds.latitudeMax,
    },
    longitude: { not: null },
  };

  if (bounds.longitudeMin !== undefined && bounds.longitudeMax !== undefined) {
    if (bounds.wrapsLongitude) {
      const existingAnd = baseWhere.AND
        ? Array.isArray(baseWhere.AND) ? baseWhere.AND : [baseWhere.AND]
        : [];
      where.AND = [
        ...existingAnd,
        {
          OR: [
            { longitude: { gte: bounds.longitudeMin } },
            { longitude: { lte: bounds.longitudeMax } },
          ],
        },
      ];
    } else {
      where.longitude = {
        not: null,
        gte: bounds.longitudeMin,
        lte: bounds.longitudeMax,
      };
    }
  }

  return where;
};

export const findProducts = async (
  filters: ProductFilters,
  sellerId?: string
) => {
  const where: Prisma.ProductWhereInput = {};
  if (sellerId !== undefined) {
    where.sellerId = sellerId;
  }

  if (filters.search) {
    const tokens = tokenizeProductSearch(filters.search);
    const tokenPredicate = (token: string) => ({
      OR: [
        { title: { contains: token, mode: "insensitive" as const } },
        { description: { contains: token, mode: "insensitive" as const } },
      ],
    });
    if (tokens.length === 1) {
      where.OR = tokenPredicate(tokens[0]).OR;
    } else if (tokens.length > 1) {
      where.AND = tokens.map(tokenPredicate);
    }
  }

  if (filters.categoryId) {
    where.categoryId = filters.categoryId;
  }

  if (filters.city) {
    where.city = { equals: filters.city, mode: "insensitive" };
  }
  if (filters.region) {
    where.region = { equals: filters.region, mode: "insensitive" };
  }
  if (filters.country) {
    where.country = { equals: filters.country, mode: "insensitive" };
  }

  if (
    filters.minPrice !== undefined ||
    filters.maxPrice !== undefined
  ) {
    where.price = {
      gte: filters.minPrice,
      lte: filters.maxPrice,
    };
  }

  const skip = (filters.page - 1) * filters.limit;
  const { latitude, longitude, radiusKm } = filters;
  const nearby = latitude !== undefined && longitude !== undefined && radiusKm !== undefined;
  const relevance = Boolean(filters.search && !filters.sort && !nearby);
  const orderBy: Prisma.ProductOrderByWithRelationInput =
    filters.sort === "oldest"
      ? { createdAt: "asc" }
      : filters.sort === "price_asc"
      ? { price: "asc" }
      : filters.sort === "price_desc"
      ? { price: "desc" }
      : { createdAt: "desc" };

  if (filters.availableFrom !== undefined && filters.availableTo !== undefined) {
    const from = new Date(`${filters.availableFrom}T00:00:00.000Z`);
    const to = new Date(`${filters.availableTo}T00:00:00.000Z`);
    const candidates = await prisma.product.findMany({
      where: nearby && latitude !== undefined && longitude !== undefined && radiusKm !== undefined
        ? nearbyCandidateWhere({ ...where, listingType: "RENT" }, latitude, longitude, radiusKm)
        : { ...where, listingType: "RENT" },
      ...(!nearby ? { orderBy } : {}),
      select: {
        id: true,
        quantityAvailable: true,
        latitude: true,
        longitude: true,
        title: true,
        description: true,
        createdAt: true,
      },
    });
    if (candidates.length === 0) return { products: [], total: 0 };

    const candidateIds = candidates.map(product => product.id);
    const [reservations, blocks] = await Promise.all([
      findOverlappingRentalReservationsForProducts(candidateIds, from, to),
      findOverlappingAvailabilityBlocksForProducts(candidateIds, from, to),
    ]);
    const reservationsByProduct = new Map<string, typeof reservations>();
    for (const reservation of reservations) {
      const group = reservationsByProduct.get(reservation.productId) ?? [];
      group.push(reservation);
      reservationsByProduct.set(reservation.productId, group);
    }
    const blocksByProduct = new Map<string, typeof blocks>();
    for (const block of blocks) {
      const group = blocksByProduct.get(block.productId) ?? [];
      group.push(block);
      blocksByProduct.set(block.productId, group);
    }

    let matches: Array<{ id: string; distanceKm?: number; title: string; description: string; createdAt: Date }> = [];
    for (const product of candidates) {
      const availableEveryDay = calculateRentalAvailability(
        product.quantityAvailable,
        from,
        to,
        reservationsByProduct.get(product.id) ?? [],
        blocksByProduct.get(product.id) ?? [],
      ).every(day => day.availableQuantity > 0);
      if (!availableEveryDay) continue;
      if (!nearby) {
        matches.push({
          id: product.id,
          title: product.title,
          description: product.description,
          createdAt: product.createdAt,
        });
        continue;
      }
      if (
        latitude === undefined || longitude === undefined || radiusKm === undefined ||
        product.latitude === null || product.longitude === null
      ) continue;
      const distanceKm = haversineDistanceKm(latitude, longitude, product.latitude, product.longitude);
      if (distanceKm <= radiusKm) matches.push({
        id: product.id,
        distanceKm,
        title: product.title,
        description: product.description,
        createdAt: product.createdAt,
      });
    }
    if (nearby) {
      matches.sort((a, b) =>
        (a.distanceKm ?? 0) - (b.distanceKm ?? 0) || a.id.localeCompare(b.id));
    } else if (relevance && filters.search) {
      matches = rankProductsBySearchRelevance(matches, filters.search);
    }
    const page = matches.slice(skip, skip + filters.limit);
    if (page.length === 0) return { products: [], total: matches.length };
    const hydrated = await prisma.product.findMany({
      where: { id: { in: page.map(product => product.id) } },
      include: productSummaryInclude,
    });
    const productsById = new Map(hydrated.map(product => [product.id, product]));
    const products = page.flatMap(({ id, distanceKm }) => {
      const product = productsById.get(id);
      if (!product) return [];
      return [distanceKm === undefined ? product : { ...product, distanceKm }];
    });
    return { products, total: matches.length };
  }

  if (
    latitude !== undefined &&
    longitude !== undefined &&
    radiusKm !== undefined
  ) {
    const candidates = await prisma.product.findMany({
      where: nearbyCandidateWhere(where, latitude, longitude, radiusKm),
      select: {
        id: true,
        latitude: true,
        longitude: true,
      },
    });
    const matches = candidates
      .flatMap((product) => {
        if (product.latitude === null || product.longitude === null) return [];
        const distanceKm = haversineDistanceKm(
          latitude,
          longitude,
          product.latitude,
          product.longitude
        );
        return distanceKm <= radiusKm
          ? [{ id: product.id, distanceKm }]
          : [];
      })
      .sort((a, b) => a.distanceKm - b.distanceKm || a.id.localeCompare(b.id));
    const page = matches.slice(skip, skip + filters.limit);
    if (page.length === 0) return { products: [], total: matches.length };

    const hydrated = await prisma.product.findMany({
      where: { id: { in: page.map(product => product.id) } },
      include: productSummaryInclude,
    });
    const productsById = new Map(hydrated.map(product => [product.id, product]));
    const products = page.flatMap(({ id, distanceKm }) => {
      const product = productsById.get(id);
      return product ? [{ ...product, distanceKm }] : [];
    });
    return { products, total: matches.length };
  }

  if (relevance && filters.search) {
    const candidates = await prisma.product.findMany({
      where,
      select: { id: true, title: true, description: true, createdAt: true },
    });
    const ranked = rankProductsBySearchRelevance(candidates, filters.search);
    const page = ranked.slice(skip, skip + filters.limit);
    if (page.length === 0) return { products: [], total: ranked.length };

    const hydrated = await prisma.product.findMany({
      where: { id: { in: page.map(product => product.id) } },
      include: productSummaryInclude,
    });
    const productsById = new Map(hydrated.map(product => [product.id, product]));
    const products = page.flatMap(({ id }) => {
      const product = productsById.get(id);
      return product ? [product] : [];
    });
    return { products, total: ranked.length };
  }

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy,
      skip,
      take: filters.limit,
      include: productSummaryInclude,
    }),
    prisma.product.count({ where }),
  ]);

  return { products, total };
};

export const findProductById = (id: string) => {
  return prisma.product.findUnique({
    where: { id },
    include: {
      seller: {
        select: userSummarySelect,
      },

      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },

      reviews: {
        include: {
          user: {
            select: userSummarySelect,
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      },
      media: {
        orderBy: {
          sortOrder: "asc",
        },
      },
    },
  });
};

export const createProduct = (
  data: Prisma.ProductUncheckedCreateInput
) => {
  return prisma.product.create({
    data,
  });
};

type ProductEditSnapshot = {
  product: Awaited<ReturnType<typeof prisma.product.findUnique>>;
  reservations: Awaited<ReturnType<typeof findRentalReservations>>;
  blocks: Awaited<ReturnType<typeof findAvailabilityBlocks>>;
  hasPendingRental: boolean;
};

export const updateProductAtomically = async (
  id: string,
  data: Prisma.ProductUncheckedUpdateInput,
  validate: (snapshot: ProductEditSnapshot) => void,
) => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await prisma.$transaction(async tx => {
        const product = await tx.product.findUnique({ where: { id } });
        const converting = product?.listingType === "RENT" && data.listingType === "SALE";
        const reducing = product?.listingType === "RENT" && typeof data.quantityAvailable === "number" &&
          data.quantityAvailable < product.quantityAvailable;
        const reservations = converting || reducing ? await findRentalReservations(id, tx) : [];
        const blocks = converting || reducing ? await findAvailabilityBlocks(id, tx) : [];
        const pending = converting ? await tx.order.findFirst({
          where: { productId: id, transactionType: "RENT", status: "PENDING" }, select: { id: true },
        }) : null;
        validate({
          product,
          reservations,
          blocks,
          hasPendingRental: Boolean(pending),
        });

        const effectiveListingType =
          data.listingType ?? product?.listingType;

        const updateData:
          Prisma.ProductUncheckedUpdateInput =
          effectiveListingType === "SALE"
            ? {
              ...data,
              rentalDepositUnitAmount: null,
            }
            : data;

        return tx.product.update({
          where: { id },
          data: updateData,
        });
      }, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10_000,
        timeout: 15_000,
      });
    } catch (caught) {
      const error = normalizeTransactionConflict(caught);
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034" && attempt < 2) continue;
      throw error;
    }
  }
};

export const deleteProduct = (id: string) => {
  return prisma.product.delete({
    where: { id },
  });
};

export const findProductOwner = (
  id: string
) => {
  return prisma.product.findUnique({
    where: { id },
    select: {
      id: true,
      sellerId: true,
    },
  });
};
export const findProductInventory = (id: string) => prisma.product.findUnique({
  where: { id },
  select: { id: true, listingType: true, quantityAvailable: true },
});
