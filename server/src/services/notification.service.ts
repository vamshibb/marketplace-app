import { NotificationType } from "../generated/prisma";
import { toNotificationDTO } from "../dto/notification.dto";
import { AppError } from "../errors/AppError";
import * as notificationRepository from "../repositories/notification.repository";
import { publishUserEvent } from "../utils/userRealtimePublisher";

const MESSAGE_NOTIFICATION_TITLE = "New Message";
const buildMessageBody = (
  senderEmail: string,
  productTitle: string
) => `${senderEmail} sent you a message about ${productTitle}`;
const ORDER_CREATED_NOTIFICATION_TITLE = "New Order";
const buildOrderCreatedBody = (
  senderEmail: string,
  productTitle: string
) => `${senderEmail} placed an order for ${productTitle}`;
const ORDER_ACCEPTED_NOTIFICATION_TITLE = "Order Accepted";
const buildOrderAcceptedBody = (
  senderEmail: string,
  productTitle: string
) => `${senderEmail} accepted your order for ${productTitle}`;
const ORDER_REJECTED_NOTIFICATION_TITLE = "Order Rejected";
const buildOrderRejectedBody = (
  senderEmail: string,
  productTitle: string
) => `${senderEmail} rejected your order for ${productTitle}`;

export interface MessageNotificationPayload {
  recipientId: string;
  sender: {
    id: string;
    email: string;
  };
  product: {
    id: string;
    title: string;
  };
  conversationId: string;
  messageId: string;
}

export interface OrderNotificationPayload {
  recipientId: string;
  sender: {
    id: string;
    email: string;
  };
  product: {
    id: string;
    title: string;
  };
  orderId: string;
}

interface NotificationBuilderResult {
  recipientId: string;
  senderId: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata: Record<string, string>;
}

type NotificationRecord = NonNullable<
  Awaited<
    ReturnType<
      typeof notificationRepository.findNotificationById
    >
  >
>;

const shouldSkipNotification = (
  senderId: string,
  recipientId: string
) => senderId === recipientId;

const buildMessageNotification = (
  payload: MessageNotificationPayload
): NotificationBuilderResult => {
  return {
    recipientId: payload.recipientId,
    senderId: payload.sender.id,
    type: NotificationType.MESSAGE,
    title: MESSAGE_NOTIFICATION_TITLE,
    body: buildMessageBody(
      payload.sender.email,
      payload.product.title
    ),
    metadata: {
      conversationId: payload.conversationId,
      messageId: payload.messageId,
      productId: payload.product.id,
    },
  };
};

const buildOrderCreatedNotification = (
  payload: OrderNotificationPayload
): NotificationBuilderResult => {
  return {
    recipientId: payload.recipientId,
    senderId: payload.sender.id,
    type: NotificationType.ORDER,
    title: ORDER_CREATED_NOTIFICATION_TITLE,
    body: buildOrderCreatedBody(
      payload.sender.email,
      payload.product.title
    ),
    metadata: {
      orderId: payload.orderId,
      productId: payload.product.id,
    },
  };
};

const buildOrderAcceptedNotification = (
  payload: OrderNotificationPayload
): NotificationBuilderResult => {
  return {
    recipientId: payload.recipientId,
    senderId: payload.sender.id,
    type: NotificationType.ORDER,
    title: ORDER_ACCEPTED_NOTIFICATION_TITLE,
    body: buildOrderAcceptedBody(
      payload.sender.email,
      payload.product.title
    ),
    metadata: {
      orderId: payload.orderId,
      productId: payload.product.id,
    },
  };
};

const buildOrderRejectedNotification = (
  payload: OrderNotificationPayload
): NotificationBuilderResult => {
  return {
    recipientId: payload.recipientId,
    senderId: payload.sender.id,
    type: NotificationType.ORDER,
    title: ORDER_REJECTED_NOTIFICATION_TITLE,
    body: buildOrderRejectedBody(
      payload.sender.email,
      payload.product.title
    ),
    metadata: {
      orderId: payload.orderId,
      productId: payload.product.id,
    },
  };
};

const safeCreateNotification = async (
  data: NotificationBuilderResult
): Promise<void> => {
  try {
    const notification = await notificationRepository.createNotification(data);
    publishUserEvent(data.recipientId, {
      type: "notification_created", data: { notificationId: notification.id },
    });
  } catch (error) {
    console.error("Failed to create notification", error);
  }
};

export const notifyReview = async (payload: {
  recipientId: string;
  senderId: string;
  reviewId: string;
  reviewType: "PRODUCT" | "USER";
  orderId: string;
  productId: string;
}): Promise<void> => {
  if (shouldSkipNotification(payload.senderId, payload.recipientId)) return;
  await safeCreateNotification({
    recipientId: payload.recipientId,
    senderId: payload.senderId,
    type: NotificationType.REVIEW,
    title: payload.reviewType === "PRODUCT" ? "New Product Review" : "New Review",
    body: payload.reviewType === "PRODUCT" ? "Your product received a new review." : "You received a new review.",
    metadata: {
      reviewId: payload.reviewId,
      reviewType: payload.reviewType,
      orderId: payload.orderId,
      productId: payload.productId,
    },
  });
};

const ensureNotificationExists = async (
  id: string
) => {
  const notification =
    await notificationRepository.findNotificationById(id);

  if (!notification) {
    throw new AppError("Notification not found", 404);
  }

  return notification;
};

const ensureRecipient = (
  notification: NotificationRecord,
  userId: string
) => {
  if (notification.recipientId !== userId) {
    throw new AppError(
      "You are not authorized to access this notification.",
      403
    );
  }
};

export const notifyMessage = async (
  payload: MessageNotificationPayload
): Promise<void> => {
  if (
    shouldSkipNotification(
      payload.sender.id,
      payload.recipientId
    )
  ) {
    return;
  }

  const notification = buildMessageNotification(payload);

  try {
    const created = await notificationRepository.createMessageNotification(notification, payload.conversationId, payload.messageId);
    if (created) publishUserEvent(payload.recipientId, {
      type: "notification_created", data: { notificationId: created.id },
    });
  } catch (error) {
    console.error("Failed to create notification", error);
  }
};

export const notifyOrderCreated = async (
  payload: OrderNotificationPayload
): Promise<void> => {
  if (
    shouldSkipNotification(
      payload.sender.id,
      payload.recipientId
    )
  ) {
    return;
  }

  const notification = buildOrderCreatedNotification(payload);

  await safeCreateNotification(notification);
};

export const notifyOrderAccepted = async (
  payload: OrderNotificationPayload
): Promise<void> => {
  if (
    shouldSkipNotification(
      payload.sender.id,
      payload.recipientId
    )
  ) {
    return;
  }

  const notification = buildOrderAcceptedNotification(payload);

  await safeCreateNotification(notification);
};

export const notifyOrderRejected = async (
  payload: OrderNotificationPayload
): Promise<void> => {
  if (
    shouldSkipNotification(
      payload.sender.id,
      payload.recipientId
    )
  ) {
    return;
  }

  const notification = buildOrderRejectedNotification(payload);

  await safeCreateNotification(notification);
};

export const getNotifications = async (
  userId: string
) => {
  const notifications =
    await notificationRepository.findUserNotifications(userId);

  return notifications.map(toNotificationDTO);
};

export const getUnreadCount = (
  userId: string
) => {
  return notificationRepository.countUnreadNotifications(userId);
};

export const markAsRead = async (
  notificationId: string,
  userId: string
) => {
  const notification = await ensureNotificationExists(
    notificationId
  );

  ensureRecipient(notification, userId);

  const updatedNotification =
    await notificationRepository.markNotificationAsRead(
      notificationId
    );

  if (!notification.isRead) publishUserEvent(userId, {
    type: "notification_read_changed", data: { scope: "notification", notificationId },
  });
  return toNotificationDTO(updatedNotification);
};

export const markAllAsRead = async (
  userId: string
) => {
  const result = await notificationRepository.markAllNotificationsAsRead(
    userId
  );
  if (result.count > 0) publishUserEvent(userId, {
    type: "notification_read_changed", data: { scope: "all" },
  });
  return result;
};

export const notifyOrderCompleted = async (payload: OrderNotificationPayload): Promise<void> => {
  if (shouldSkipNotification(payload.sender.id, payload.recipientId)) return;
  await safeCreateNotification({
    recipientId: payload.recipientId,
    senderId: payload.sender.id,
    type: NotificationType.ORDER,
    title: "Order Completed",
    body: `${payload.sender.email} completed the order for ${payload.product.title}`,
    metadata: { orderId: payload.orderId, productId: payload.product.id },
  });
};

export const notifyRentalTransition = async (
  payload: OrderNotificationPayload,
  action: "start" | "return" | "confirm-return" | "cancel",
): Promise<void> => {
  if (shouldSkipNotification(payload.sender.id, payload.recipientId)) return;
  const titles = {
    start: "Rental Started",
    return: "Rental Marked Returned",
    "confirm-return": "Rental Return Confirmed",
    cancel: "Rental Cancelled",
  };
  const descriptions = {
    start: "started the rental",
    return: "marked the rental item returned",
    "confirm-return": "confirmed the rental return",
    cancel: "cancelled the rental",
  };
  await safeCreateNotification({
    recipientId: payload.recipientId,
    senderId: payload.sender.id,
    type: NotificationType.ORDER,
    title: titles[action],
    body: `${payload.sender.email} ${descriptions[action]} for ${payload.product.title}`,
    metadata: { orderId: payload.orderId, productId: payload.product.id },
  });
};

export const notifyRentalDispute = async (
  payload: OrderNotificationPayload,
  action: "opened" | "cancelled" | "resolved",
): Promise<void> => {
  if (shouldSkipNotification(payload.sender.id, payload.recipientId)) return;

  const titles = {
    opened: "Rental Dispute Opened",
    cancelled: "Rental Dispute Cancelled",
    resolved: "Rental Dispute Resolved",
  };

  const descriptions = {
    opened: "opened a rental dispute",
    cancelled: "cancelled the rental dispute",
    resolved: "resolved the rental dispute",
  };

  await safeCreateNotification({
    recipientId: payload.recipientId,
    senderId: payload.sender.id,
    type: NotificationType.ORDER,
    title: titles[action],
    body: `${payload.sender.email} ${descriptions[action]} for ${payload.product.title}`,
    metadata: {
      orderId: payload.orderId,
      productId: payload.product.id,
    },
  });
};
