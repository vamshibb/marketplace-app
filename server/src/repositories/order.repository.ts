import { findOverlappingRentalReservations, findOverlappingAvailabilityBlocks } from "./rentalInventory.repository";
import { calculateRentalAvailability } from "../utils/rentalAvailability";
import { userSummarySelect } from "./user.select";
import {
  OrderStatus, PaymentPurpose,
  PaymentStatus,
  Prisma,
  RentalDisputeResolution,
  RentalDisputeStatus,
} from "../generated/prisma";
import { prisma } from "../prisma/client";
import { normalizeTransactionConflict } from "../utils/transactionConflict";

const settleRentalReturnAtomically = async (
  id: string,
  sellerId: string,
  phase: "prepare" | "complete"
) => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({
          where: { id },
          select: orderSelect,
        });

        if (
          !order ||
          order.sellerId !== sellerId ||
          order.transactionType !== "RENT"
        ) {
          return { kind: "conflict" as const };
        }

        if (order.status === OrderStatus.COMPLETED) {
          return { kind: "already-completed" as const, order };
        }

        if (order.status !== OrderStatus.RETURN_PENDING) {
          return { kind: "conflict" as const };
        }

        const dispute = await tx.rentalDispute.findUnique({
          where: { orderId: id },
          select: { status: true, resolution: true },
        });

        if (dispute?.status === RentalDisputeStatus.OPEN ||
          dispute?.status === RentalDisputeStatus.RESOLVING) {
          return { kind: "open-dispute" as const };
        }

        const depositRequired = order.rentalDepositAmount?.gt(0) ?? false;
        const deposit = await tx.payment.findUnique({
          where: { orderId_purpose: { orderId: id, purpose: PaymentPurpose.RENT_DEPOSIT } },
          select: { status: true },
        });

        if (depositRequired !== Boolean(deposit)) {
          return { kind: "deposit-conflict" as const };
        }

        if (dispute?.status === RentalDisputeStatus.RESOLVED) {
          const settlementMatches =
            (dispute.resolution === RentalDisputeResolution.RELEASE_DEPOSIT &&
              (!depositRequired || deposit?.status === PaymentStatus.CANCELLED)) ||
            (dispute.resolution === RentalDisputeResolution.CAPTURE_DEPOSIT &&
              deposit?.status === PaymentStatus.CAPTURED);
          if (order.returnSettlementStartedAt || !settlementMatches) {
            return { kind: "deposit-conflict" as const };
          }
        } else if (deposit && deposit.status !== PaymentStatus.CANCELLED) {
          if (phase !== "prepare" || deposit.status !== PaymentStatus.AUTHORIZED) {
            return { kind: "deposit-conflict" as const };
          }

          // The committed claim closes dispute opening before touching the provider.
          if (!order.returnSettlementStartedAt) {
            await tx.order.update({
              where: { id, sellerId, status: OrderStatus.RETURN_PENDING },
              data: { returnSettlementStartedAt: new Date() },
              select: { id: true },
            });
          }

          return { kind: "release-required" as const };
        }

        const updated = await tx.order.update({
          where: {
            id,
            sellerId,
            transactionType: "RENT",
            status: OrderStatus.RETURN_PENDING,
          },
          data: {
            status: OrderStatus.COMPLETED,
          },
          select: orderSelect,
        });

        return {
          kind: "completed" as const,
          order: updated,
        };
      }, {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10_000,
        timeout: 15_000,
      });
    } catch (caught) {
      const error = normalizeTransactionConflict(caught);

      if (
        error instanceof
        Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034" &&
        attempt < 2
      ) {
        continue;
      }

      if (
        error instanceof
        Prisma.PrismaClientKnownRequestError &&
        (error.code === "P2034" ||
          error.code === "P2025")
      ) {
        return { kind: "conflict" as const };
      }

      throw error;
    }
  }
};

export const prepareRentalReturnAtomically = (id: string, sellerId: string) =>
  settleRentalReturnAtomically(id, sellerId, "prepare");

export const confirmRentalReturnAtomically = (id: string, sellerId: string) =>
  settleRentalReturnAtomically(id, sellerId, "complete");

// Stock and order status commit together. The stock predicate prevents
// overselling; a failed conditional order update rolls back the decrement.
export const acceptSaleOrder = async (id: string, sellerId: string) => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await prisma.$transaction(async tx => {
        const order = await tx.order.findUnique({ where: { id }, select: orderSelect });
        if (!order || order.sellerId !== sellerId || order.status !== OrderStatus.PENDING ||
          order.transactionType !== "SALE" || !Number.isInteger(order.quantity) || order.quantity < 1) {
          return { kind: "conflict" as const };
        }
        const product = await tx.product.findUnique({
          where: { id: order.productId }, select: { listingType: true },
        });
        if (!product || product.listingType !== "SALE") return { kind: "not-sale" as const };
        const stock = await tx.product.updateMany({
          where: { id: order.productId, listingType: "SALE", quantityAvailable: { gte: order.quantity } },
          data: { quantityAvailable: { decrement: order.quantity } },
        });
        if (!stock.count) return { kind: "unavailable" as const };
        const updated = await tx.order.update({
          where: { id, sellerId, status: OrderStatus.PENDING, transactionType: "SALE" },
          data: { status: OrderStatus.ACCEPTED },
          select: orderSelect,
        });
        return { kind: "accepted" as const, order: updated };
      }, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10_000,
        timeout: 15_000,
      });
    } catch (caught) {
      const error = normalizeTransactionConflict(caught);
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2034" && attempt < 2) continue;
        if (error.code === "P2034" || error.code === "P2025") return { kind: "conflict" as const };
      }
      throw error;
    }
  }
};

// All reservation reads and the conditional acceptance share a serializable snapshot.
// Predicate conflicts between overlapping accepts cause P2034 and a fresh retry.
export const acceptRentalOrder = async (id: string, sellerId: string) => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({
          where: { id }, select: orderSelect,
        });
        if (!order || order.sellerId !== sellerId || order.status !== OrderStatus.PENDING ||
          order.transactionType !== "RENT" || !order.requestedFrom || !order.requestedTo) {
          return { kind: "conflict" as const };
        }
        const product = await tx.product.findUniqueOrThrow({
          where: { id: order.productId }, select: { quantityAvailable: true },
        });
        const reservations = await findOverlappingRentalReservations(order.productId, order.requestedFrom, order.requestedTo, tx);
        const blocks = await findOverlappingAvailabilityBlocks(order.productId, order.requestedFrom, order.requestedTo, tx);
        const days = calculateRentalAvailability(product.quantityAvailable, order.requestedFrom, order.requestedTo, reservations, blocks);
        if (days.some(day => day.availableQuantity < order.quantity)) {
          return { kind: "unavailable" as const };
        }
        const updated = await tx.order.update({
          where: { id, sellerId, status: OrderStatus.PENDING, transactionType: "RENT" },
          data: { status: OrderStatus.ACCEPTED },
          select: orderSelect,
        });
        return { kind: "accepted" as const, order: updated };
      }, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10_000,
        timeout: 15_000,
      });
    } catch (caught) {
      const error = normalizeTransactionConflict(caught);
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2034" && attempt < 2) continue;
        if (error.code === "P2034" || error.code === "P2025") return { kind: "conflict" as const };
      }
      throw error;
    }
  }
};


export const orderSelect = {
  id: true,
  buyerId: true,
  sellerId: true,
  productId: true,
  productTitle: true,
  quantity: true,
  unitPrice: true,
  currency: true,
  subtotal: true,
  rentalDays: true,
  rentalDepositAmount: true,
  returnSettlementStartedAt: true,
  status: true,
  transactionType: true,
  requestedFrom: true,
  requestedTo: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
  buyer: {
    select: userSummarySelect,
  },
  seller: {
    select: userSummarySelect,
  },
  product: {
    select: {
      id: true,
      title: true,
    },
  },
  payments: {
    select: {
      purpose: true,
      status: true,
    },
  },
} satisfies Prisma.OrderSelect;

export const findOrderById = (
  id: string
) => {
  return prisma.order.findUnique({
    where: { id },
    select: orderSelect,
  });
};

export const findActiveOrderByBuyerAndProduct = (
  buyerId: string,
  productId: string
) => {
  return prisma.order.findFirst({
    where: {
      buyerId,
      productId,
      transactionType: "SALE",
      status: {
        in: [
          OrderStatus.PENDING,
          OrderStatus.ACCEPTED,
        ],
      },
    },
    select: orderSelect,
  });
};

export const findOrdersByBuyer = (
  buyerId: string,
  take = 20
) => {
  return prisma.order.findMany({
    where: { buyerId },
    select: orderSelect,
    orderBy: {
      createdAt: "desc",
    },
    take,
  });
};

export const findOrdersBySeller = (
  sellerId: string,
  take = 20
) => {
  return prisma.order.findMany({
    where: { sellerId },
    select: orderSelect,
    orderBy: {
      createdAt: "desc",
    },
    take,
  });
};

export const createOrder = (
  data: Prisma.OrderUncheckedCreateInput
) => {
  return prisma.order.create({
    data,
    select: orderSelect,
  });
};

// Reading the listing and inserting PENDING in one Serializable transaction
// conflicts with a RENT-to-SALE edit's pending-order predicate/product write.
export const createRentalOrderAtomically = async (
  data: Prisma.OrderUncheckedCreateInput,
  validate: (product: { listingType: string } | null) => void,
) => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await prisma.$transaction(async tx => {
        const product = await tx.product.findUnique({ where: { id: data.productId }, select: { listingType: true } });
        validate(product);
        return tx.order.create({ data, select: orderSelect });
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

// The status and actor predicates are part of the UPDATE, not just a prior read.
export const updateOrderStatus = async (
  id: string,
  status: OrderStatus,
  expectedStatus: OrderStatus,
  actor: { buyerId: string } | { sellerId: string },
  transactionType?: "SALE" | "RENT",
) => {
  try {
    return await prisma.order.update({
      where: { id, status: expectedStatus, ...actor, transactionType },
      data: { status },
      select: orderSelect,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return null;
    }
    throw error;
  }
};

export const startRentalAtomically = async (
  orderId: string,
  sellerId: string
) => {
  return prisma.$transaction(
    async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        select: orderSelect,
      });

      if (
        !order ||
        order.transactionType !== "RENT" ||
        order.status !== OrderStatus.ACCEPTED ||
        order.sellerId !== sellerId
      ) {
        return { kind: "conflict" as const };
      }

      const mainPaymentReady = order.payments.some(
        (payment) =>
          payment.purpose === PaymentPurpose.RENT &&
          payment.status === PaymentStatus.CAPTURED
      );

      if (!mainPaymentReady) {
        return { kind: "main-payment-required" as const };
      }

      const depositRequired =
        order.rentalDepositAmount !== null &&
        Number(order.rentalDepositAmount) > 0;

      const depositReady =
        !depositRequired ||
        order.payments.some(
          (payment) =>
            payment.purpose === PaymentPurpose.RENT_DEPOSIT &&
            (payment.status === PaymentStatus.AUTHORIZED ||
              payment.status === PaymentStatus.CAPTURED)
        );

      if (!depositReady) {
        return { kind: "deposit-required" as const };
      }

      const updated = await tx.order.updateMany({
        where: {
          id: orderId,
          sellerId,
          transactionType: "RENT",
          status: OrderStatus.ACCEPTED,
        },
        data: {
          status: OrderStatus.ACTIVE,
        },
      });

      if (updated.count !== 1) {
        return { kind: "conflict" as const };
      }

      const startedOrder = await tx.order.findUnique({
        where: { id: orderId },
        select: orderSelect,
      });

      if (!startedOrder) {
        return { kind: "conflict" as const };
      }

      return {
        kind: "started" as const,
        order: startedOrder,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 10_000,
      timeout: 15_000,
    }
  );
};

export { findOverlappingRentalReservations } from "./rentalInventory.repository";
