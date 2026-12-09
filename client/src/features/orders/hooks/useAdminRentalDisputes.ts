import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { isAxiosError } from "axios";
import toast from "react-hot-toast";
import { useEffect } from "react";

import {
  getActiveRentalDisputes,
  resolveRentalDispute,
  type AdminRentalDispute,
  type RentalDisputeResolution,
} from "../api/orderApi";
import { ordersQueryKeys } from "../queryKeys";
import { subscribeToRealtimeEvents } from "../../../shared/realtime/realtimeEvents";

export const useAdminRentalDisputesQuery = () => {
  const client = useQueryClient();

  useEffect(() => {
    const unsubscribe = subscribeToRealtimeEvents(
      (eventName) => {
        if (
          eventName !== "admin_rental_disputes_changed" &&
          eventName !== "connected"
        ) {
          return;
        }

        void client.invalidateQueries({
          queryKey: ordersQueryKeys.adminDisputes(),
          refetchType: "active",
        });
      }
    );

    return unsubscribe;
  }, [client]);

  return useQuery({
    queryKey: ordersQueryKeys.adminDisputes(),
    queryFn: ({ signal }) =>
      getActiveRentalDisputes(signal),
    retry: false,
  });
};

export const useResolveRentalDisputeMutation = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({
      disputeId,
      resolution,
    }: {
      disputeId: string;
      resolution: RentalDisputeResolution;
    }) =>
      resolveRentalDispute(
        disputeId,
        resolution
      ),

    onSuccess: (resolvedDispute) => {
      client.setQueryData<AdminRentalDispute[]>(
        ordersQueryKeys.adminDisputes(),
        (current) =>
          current?.filter(
            (dispute) =>
              dispute.id !== resolvedDispute.id
          ) ?? []
      );

      void client.invalidateQueries({
        queryKey: ["orders"],
        refetchType: "active",
      });

      toast.success("Rental dispute resolved.");
    },

    onError: (error) => {
      const message: unknown = isAxiosError(error)
        ? error.response?.data?.message
        : undefined;

      toast.error(
        typeof message === "string"
          ? message
          : error instanceof Error
            ? error.message
            : "Unable to resolve rental dispute."
      );
    },
  });
};
