import { AppError } from "../errors/AppError";
import { toMessageDTO } from "../dto/message.dto";
import * as conversationRepository from "../repositories/conversation.repository";
import * as messageRepository from "../repositories/message.repository";
import * as notificationService from "./notification.service";
import { publishUserEvent } from "../utils/userRealtimePublisher";
import * as userBlockRepository from "../repositories/userBlock.repository";

const ensureConversationExists = async (
  conversationId: string
) => {
  const conversation =
    await conversationRepository.findConversationById(
      conversationId
    );

  if (!conversation) {
    throw new AppError("Conversation not found", 404);
  }

  return conversation;
};

const ensureParticipant = async (
  conversationId: string,
  userId: string
) => {
  const conversation = await ensureConversationExists(
    conversationId
  );

  if (
    !conversation.participants.some(
      (participant) => participant.userId === userId
    )
  ) {
    throw new AppError(
      "You are not a participant in this conversation.",
      403
    );
  }

  return conversation;
};

export const sendMessage = async (
  conversationId: string,
  senderId: string,
  content: string
) => {
  const trimmedContent = content.trim();

  if (!trimmedContent) {
    throw new AppError("Message content is required", 400);
  }

  const conversation = await ensureParticipant(
    conversationId,
    senderId
  );

  const recipient = conversation.participants.find(
    (participant) => participant.userId !== senderId
  );

  if (recipient) {
    const block = await userBlockRepository.findBlockBetweenUsers(
      senderId,
      recipient.userId
    );

    if (block) {
      throw new AppError(
        "You cannot send messages to this user.",
        403
      );
    }
  }
  const message =
    await messageRepository.createMessageAndUpdateLastMessageAt({
      conversationId,
      senderId,
      content: trimmedContent,
    });

  for (const participant of conversation.participants) {
    publishUserEvent(participant.userId, {
      type: "message_created",
      data: { conversationId, messageId: message.id, senderId },
    });
  }

  const sender = conversation.participants.find(
    (participant) => participant.userId === senderId
  )!.user;

  if (recipient && conversation.product) {
    await notificationService.notifyMessage({
      recipientId: recipient.userId,
      sender,
      product: conversation.product,
      conversationId,
      messageId: message.id,
    });
  }

  return toMessageDTO(message, sender);
};

export const getConversationMessages = async (
  conversationId: string,
  userId: string
) => {
  const conversation = await ensureParticipant(
    conversationId,
    userId
  );

  const messages =
    await messageRepository.findMessagesByConversation(
      conversationId
    );

  const participantsById = new Map(
    conversation.participants.map((participant) => [
      participant.userId,
      participant.user,
    ])
  );

  return messages.map((message) => {
    const sender = participantsById.get(message.senderId);

    if (!sender) {
      throw new AppError("Message sender not found", 500);
    }

    return toMessageDTO(message, sender);
  });
};
