import type { OrderRole } from "./types";
export const ordersQueryKeys = {
  root: (userId: string | undefined) => ["orders", userId] as const,

  adminDisputes: () =>
    ["orders", "admin", "rental-disputes"] as const,

  availabilityRoot: (productId: string) =>
    ["rental-availability", productId] as const,

  availability: (
    productId: string,
    from: string,
    to: string
  ) => ["rental-availability", productId, from, to] as const,

  detail: (
    userId: string | undefined,
    id: string
  ) => ["orders", userId, "detail", id] as const,

  action: (
    userId: string | undefined,
    id: string
  ) => ["orders", userId, "action", id] as const,

  dispute: (
    userId: string | undefined,
    orderId: string
  ) => ["orders", userId, "dispute", orderId] as const,

  list: (
    userId: string | undefined,
    role: OrderRole
  ) => ["orders", userId, role] as const,
};
