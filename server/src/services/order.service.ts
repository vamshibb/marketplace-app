import { publishAvailabilityChanged } from "../utils/availabilityPublisher";
import { findOverlappingAvailabilityBlocks } from "../repositories/rentalInventory.repository";
import { validateRentalRequest } from "./rentalRules";
import { calculateRentalAvailability } from "../utils/rentalAvailability";
import {
  OrderStatus,
  Prisma,
} from "../generated/prisma";
import { toOrderDTO } from "../dto/order.dto";
import { AppError } from "../errors/AppError";
import * as authRepository from "../repositories/auth.repository";
import * as orderRepository from "../repositories/order.repository";
import * as productRepository from "../repositories/product.repository";
import * as notificationService from "./notification.service";
import * as paymentService from "./payment.service";
import { getConfiguredPaymentProvider } from "./paymentProvider";
import { publishOrderChanged } from "../utils/userRealtimePublisher";

type OrderRecord = NonNullable<
  Awaited<
    ReturnType<typeof orderRepository.findOrderById>
  >
>;

interface OrderCreateData {
  quantity?: number;
  requestedFrom?: Date;
  requestedTo?: Date;
  notes?: string;
}

const ensureOrderExists = async (
  orderId: string
) => {
  const order = await orderRepository.findOrderById(orderId);

  if (!order) {
    throw new AppError("Order not found", 404);
  }

  return order;
};

const ensureUserExists = async (
  userId: string
) => {
  const user = await authRepository.findUserById(userId);

  if (!user) {
    throw new AppError("User not found", 404);
  }

  return user;
};

const ensureBuyer = (
  order: OrderRecord,
  userId: string
) => {
  if (order.buyerId !== userId) {
    throw new AppError(
      "You are not authorized to perform this action.",
      403
    );
  }
};

const ensureSeller = (
  order: OrderRecord,
  userId: string
) => {
  if (order.sellerId !== userId) {
    throw new AppError(
      "You are not authorized to perform this action.",
      403
    );
  }
};

const emitOrderChanged = (
  orderId: string,
  buyerId: string,
  sellerId: string,
) => {
  publishOrderChanged(buyerId, sellerId, orderId);
};

const ensurePendingOrder = (
  order: OrderRecord,
  action: "accepted" | "rejected" | "cancelled"
) => {
  if (order.status !== OrderStatus.PENDING) {
    throw new AppError(
      `Only pending orders can be ${action}.`,
      409
    );
  }
};

const ensureProductCanBeOrdered = async (
  productId: string,
  buyerId: string
) => {
  const product = await productRepository.findProductById(
    productId
  );

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  if (product.sellerId === buyerId) {
    throw new AppError(
      "You cannot order your own product",
      400
    );
  }

  const activeOrder = product.listingType === "RENT" ? null :
    await orderRepository.findActiveOrderByBuyerAndProduct(
      buyerId,
      productId
    );

  if (activeOrder) {
    throw new AppError(
      "An active order already exists for this product",
      409
    );
  }

  return product;
};

const buildOrderCreateInput = (
  product: Awaited<
    ReturnType<typeof ensureProductCanBeOrdered>
  >,
  buyerId: string,
  data: OrderCreateData
): Prisma.OrderUncheckedCreateInput => {
  const quantity = data.quantity ?? 1;

  if (product.listingType === "RENT") {
    if (!data.requestedFrom || !data.requestedTo) {
      throw new AppError(
        "Rental orders require requestedFrom and requestedTo.",
        400
      );
    }

    const fromUtc = Date.UTC(
      data.requestedFrom.getUTCFullYear(),
      data.requestedFrom.getUTCMonth(),
      data.requestedFrom.getUTCDate()
    );

    const toUtc = Date.UTC(
      data.requestedTo.getUTCFullYear(),
      data.requestedTo.getUTCMonth(),
      data.requestedTo.getUTCDate()
    );

    const rentalDays =
      (toUtc - fromUtc) / 86_400_000;

    const subtotal =
      product.price * quantity * rentalDays;

    const rentalDepositAmount =
      Number(product.rentalDepositUnitAmount ?? 0) *
      quantity;

    return {
      buyerId,
      sellerId: product.sellerId,
      productId: product.id,
      productTitle: product.title,

      quantity,
      unitPrice: product.price,
      currency: product.currency,
      subtotal,
      rentalDays,
      rentalDepositAmount,

      transactionType: product.listingType,
      requestedFrom: data.requestedFrom,
      requestedTo: data.requestedTo,
      notes: data.notes,
    };
  }

  return {
    buyerId,
    sellerId: product.sellerId,
    productId: product.id,
    productTitle: product.title,

    quantity,
    unitPrice: product.price,
    currency: product.currency,
    subtotal: product.price * quantity,
    rentalDays: null,
    rentalDepositAmount: null,

    transactionType: product.listingType,
    requestedFrom: null,
    requestedTo: null,
    notes: data.notes,
  };
};

export const createOrder = async (
  productId: string,
  buyerId: string,
  data: OrderCreateData
) => {
  const product = await ensureProductCanBeOrdered(
    productId,
    buyerId
  );

  if (product.listingType === "SALE" && (data.quantity ?? 1) > product.quantityAvailable) {
    throw new AppError("Requested quantity exceeds available stock.", 409);
  }

  if (product.listingType === "RENT") {
    const dates = validateRentalRequest(product, data);
    data = { ...data, ...dates };
    // Early validation only: PENDING requests do not reserve inventory.
    // Seller acceptance retains the authoritative Serializable check.
    const reservations = await orderRepository.findOverlappingRentalReservations(
      product.id, dates.requestedFrom, dates.requestedTo,
    );
    const blocks = await findOverlappingAvailabilityBlocks(product.id, dates.requestedFrom, dates.requestedTo);
    const days = calculateRentalAvailability(
      product.quantityAvailable, dates.requestedFrom, dates.requestedTo, reservations, blocks,
    );
    if (days.some(day => day.availableQuantity < (data.quantity ?? 1))) {
      throw new AppError("Requested rental dates are no longer available for the selected quantity.", 409);
    }
  }

  const buyer = await ensureUserExists(buyerId);

  const orderData = buildOrderCreateInput(
    product,
    buyerId,
    data
  );

  let order;
  try {
    order = product.listingType === "RENT"
      ? await orderRepository.createRentalOrderAtomically(orderData, current => {
        if (!current || current.listingType !== "RENT") {
          throw new AppError("Listing is no longer available for rental requests. Please refresh and try again.", 409);
        }
      })
      : await orderRepository.createOrder(orderData);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      throw new AppError("Rental state changed concurrently. Please refresh and try again.", 409);
    }
    throw error;
  }

  await notificationService.notifyOrderCreated({
    recipientId: product.sellerId,
    sender: buyer,
    product: {
      id: product.id,
      title: product.title,
    },
    orderId: order.id,
  });

  return toOrderDTO(order);
};

export const acceptOrder = async (
  orderId: string,
  sellerId: string
) => {
  const order = await ensureOrderExists(orderId);

  ensureSeller(order, sellerId);
  ensurePendingOrder(order, "accepted");

  let updatedOrder;
  if (order.transactionType === "RENT") {
    const result = await orderRepository.acceptRentalOrder(orderId, sellerId);
    if (result.kind === "unavailable") {
      throw new AppError("Rental availability conflict: insufficient quantity for these dates.", 409);
    }
    if (result.kind === "conflict") {
      throw new AppError("Order changed concurrently. Please refresh and try again.", 409);
    }
    updatedOrder = result.order;
  } else {
    const result = await orderRepository.acceptSaleOrder(orderId, sellerId);
    if (result.kind === "unavailable") {
      throw new AppError("Insufficient stock to accept this order. The order remains pending.", 409);
    }
    if (result.kind === "not-sale") {
      throw new AppError("Cannot accept this order because the product is no longer a SALE listing.", 409);
    }
    if (result.kind === "conflict") {
      throw new AppError("Order or stock changed concurrently. Please refresh and try again.", 409);
    }
    updatedOrder = result.order;
  }
  if (!updatedOrder) throw new AppError("Only pending orders can be accepted.", 409);
  emitOrderChanged(updatedOrder.id, updatedOrder.buyerId, updatedOrder.sellerId);
  if (order.transactionType === "RENT") {
    publishAvailabilityChanged(order.productId, "RENTAL_ACCEPTED");
  }

  const seller = await ensureUserExists(sellerId);

  await notificationService.notifyOrderAccepted({
    recipientId: order.buyerId,
    sender: seller,
    product: order.product,
    orderId: order.id,
  });

  return toOrderDTO(updatedOrder);
};

export const rejectOrder = async (
  orderId: string,
  sellerId: string
) => {
  const order = await ensureOrderExists(orderId);

  ensureSeller(order, sellerId);
  ensurePendingOrder(order, "rejected");

  const updatedOrder = await orderRepository.updateOrderStatus(
    orderId,
    OrderStatus.REJECTED,
    OrderStatus.PENDING,
    { sellerId }
  );
  if (!updatedOrder) throw new AppError("Only pending orders can be rejected.", 409);

  emitOrderChanged(updatedOrder.id, updatedOrder.buyerId, updatedOrder.sellerId);

  const seller = await ensureUserExists(sellerId);

  await notificationService.notifyOrderRejected({
    recipientId: order.buyerId,
    sender: seller,
    product: order.product,
    orderId: order.id,
  });

  return toOrderDTO(updatedOrder);
};

const cancelAcceptedRental = async (order: OrderRecord, userId: string) => {
  const isBuyer = order.buyerId === userId;
  if (!isBuyer) ensureSeller(order, userId);
  const actor = isBuyer ? { buyerId: userId } : { sellerId: userId };

  if (order.status === OrderStatus.ACCEPTED) {
    const claimed = await orderRepository.updateOrderStatus(
      order.id, OrderStatus.CANCELLING, OrderStatus.ACCEPTED, actor, "RENT"
    );
    if (claimed) {
      emitOrderChanged(claimed.id, claimed.buyerId, claimed.sellerId);
    } else {
      const latest = await ensureOrderExists(order.id);
      if (latest.status === OrderStatus.CANCELLED) return toOrderDTO(latest);
      if (latest.status !== OrderStatus.CANCELLING) {
        throw new AppError("Rental state changed concurrently. Please refresh and try again.", 409);
      }
    }
  }

  await paymentService.settleAcceptedRentalCancellation(order.id);

  const cancelled = await orderRepository.updateOrderStatus(
    order.id, OrderStatus.CANCELLED, OrderStatus.CANCELLING, actor, "RENT"
  );
  if (!cancelled) {
    const latest = await ensureOrderExists(order.id);
    if (latest.status === OrderStatus.CANCELLED) return toOrderDTO(latest);
    throw new AppError("Rental state changed concurrently. Please refresh and try again.", 409);
  }

  emitOrderChanged(cancelled.id, cancelled.buyerId, cancelled.sellerId);
  publishAvailabilityChanged(cancelled.productId, "RENTAL_CANCELLED");
  await notificationService.notifyRentalTransition({
    recipientId: isBuyer ? cancelled.sellerId : cancelled.buyerId,
    sender: isBuyer ? cancelled.buyer : cancelled.seller,
    product: cancelled.product,
    orderId: cancelled.id,
  }, "cancel");

  return toOrderDTO(cancelled);
};

export const cancelOrder = async (orderId: string, userId: string) => {
  const order = await ensureOrderExists(orderId);

  if (
    order.transactionType === "RENT" &&
    (order.status === OrderStatus.ACCEPTED || order.status === OrderStatus.CANCELLING)
  ) {
    return cancelAcceptedRental(order, userId);
  }

  ensureBuyer(order, userId);
  ensurePendingOrder(order, "cancelled");

  const updatedOrder = await orderRepository.updateOrderStatus(
    orderId,
    OrderStatus.CANCELLED,
    OrderStatus.PENDING,
    { buyerId: userId }
  );
  if (!updatedOrder) throw new AppError("Only pending orders can be cancelled.", 409);

  emitOrderChanged(updatedOrder.id, updatedOrder.buyerId, updatedOrder.sellerId);

  return toOrderDTO(updatedOrder);
};

export const getBuyerOrders = async (
  buyerId: string
) => {
  const orders = await orderRepository.findOrdersByBuyer(buyerId);

  return orders.map(toOrderDTO);
};

export const getSellerOrders = async (
  sellerId: string
) => {
  const orders = await orderRepository.findOrdersBySeller(sellerId);

  return orders.map(toOrderDTO);
};

export const getOrder = async (
  orderId: string,
  userId: string
) => {
  const order = await ensureOrderExists(orderId);

  if (
    order.buyerId !== userId &&
    order.sellerId !== userId
  ) {
    throw new AppError(
      "You are not authorized to perform this action.",
      403
    );
  }

  return toOrderDTO(order);
};

export const completeOrder = async (orderId: string, buyerId: string) => {
  const order = await ensureOrderExists(orderId);
  ensureBuyer(order, buyerId);
  if (order.transactionType !== "SALE") throw new AppError("Rental orders must use the rental return lifecycle.", 409);
  if (order.status !== OrderStatus.ACCEPTED) {
    throw new AppError("Only accepted orders can be completed.", 409);
  }
  const updatedOrder = await orderRepository.updateOrderStatus(
    orderId, OrderStatus.COMPLETED, OrderStatus.ACCEPTED, { buyerId }, "SALE"
  );
  if (!updatedOrder) throw new AppError("Only accepted orders can be completed.", 409);

  emitOrderChanged(updatedOrder.id, updatedOrder.buyerId, updatedOrder.sellerId);

  await notificationService.notifyOrderCompleted({
    recipientId: updatedOrder.sellerId,
    sender: updatedOrder.buyer,
    product: updatedOrder.product,
    orderId: updatedOrder.id,
  });
  return toOrderDTO(updatedOrder);
};

type RentalAction = "start" | "return" | "confirm-return";
const rentalTransitions = {
  start: { from: OrderStatus.ACCEPTED, to: OrderStatus.ACTIVE, role: "seller" },
  return: { from: OrderStatus.ACTIVE, to: OrderStatus.RETURN_PENDING, role: "buyer" },
  "confirm-return": { from: OrderStatus.RETURN_PENDING, to: OrderStatus.COMPLETED, role: "seller" },
} as const;

export const transitionRental = async (
  orderId: string,
  userId: string,
  action: RentalAction
) => {
  const order = await ensureOrderExists(orderId);
  const transition = rentalTransitions[action];

  if (transition.role === "seller") {
    ensureSeller(order, userId);
  } else {
    ensureBuyer(order, userId);
  }

  if (
    order.transactionType !== "RENT" ||
    (order.status !== transition.from &&
      !(action === "confirm-return" && order.status === OrderStatus.COMPLETED))
  ) {
    throw new AppError(
      `Only ${transition.from} rental orders support this action.`,
      409
    );
  }

  const actor =
    transition.role === "seller"
      ? { sellerId: userId }
      : { buyerId: userId };

  let updated;

  if (action === "start") {
    await paymentService.captureRentalPaymentForStart(orderId);

    const result =
      await orderRepository.startRentalAtomically(
        orderId,
        userId
      );

    if (result.kind === "main-payment-required") {
      throw new AppError(
        "Rental payment must be authorized before starting the rental.",
        409
      );
    }

    if (result.kind === "deposit-required") {
      throw new AppError(
        "Rental security deposit must be authorized before starting the rental.",
        409
      );
    }

    if (result.kind === "conflict") {
      throw new AppError(
        "Rental state changed concurrently. Please refresh and try again.",
        409
      );
    }

    updated = result.order;
  } else if (action === "confirm-return") {
    let result =
      await orderRepository.prepareRentalReturnAtomically(
        orderId,
        userId
      );

    if (result.kind === "release-required") {
      await paymentService.releaseRentalDeposit(
        orderId,
        getConfiguredPaymentProvider()
      );
      result = await orderRepository.confirmRentalReturnAtomically(orderId, userId);
    }

    if (result.kind === "already-completed") {
      return toOrderDTO(result.order);
    }

    if (result.kind === "open-dispute") {
      throw new AppError(
        "Resolve the rental dispute before confirming the return.",
        409
      );
    }

    if (result.kind === "deposit-conflict" || result.kind === "release-required") {
      throw new AppError(
        "Rental deposit settlement must match the return outcome before completion.",
        409
      );
    }

    if (result.kind === "conflict") {
      throw new AppError(
        "Rental state changed concurrently. Please refresh and try again.",
        409
      );
    }

    updated = result.order;
  } else {
    updated =
      await orderRepository.updateOrderStatus(
        orderId,
        transition.to,
        transition.from,
        actor,
        "RENT"
      );

    if (!updated) {
      throw new AppError(
        "Order changed concurrently. Please refresh and try again.",
        409
      );
    }
  }

  emitOrderChanged(updated.id, updated.buyerId, updated.sellerId);

  if (action === "confirm-return") {
    publishAvailabilityChanged(
      order.productId,
      "RENTAL_COMPLETED"
    );
  }

  await notificationService.notifyRentalTransition(
    {
      recipientId:
        transition.role === "seller"
          ? updated.buyerId
          : updated.sellerId,
      sender:
        transition.role === "seller"
          ? updated.seller
          : updated.buyer,
      product: updated.product,
      orderId: updated.id,
    },
    action
  );

  return toOrderDTO(updated);
};
