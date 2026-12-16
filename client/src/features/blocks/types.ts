export interface UserBlock {
  id: string;
  blockerId: string;
  blockedUserId: string;
  createdAt: string;
}

export interface UnblockUserResult {
  blockedUserId: string;
}

export interface UserBlockStatus {
  blockedByMe: boolean;
  blockedMe: boolean;
  messagingBlocked: boolean;
}
