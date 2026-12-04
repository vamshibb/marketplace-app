import { useState } from "react";

import { Button } from "../../../shared/ui/Button";
import {
  useAdminRentalDisputesQuery,
  useResolveRentalDisputeMutation,
} from "../hooks/useAdminRentalDisputes";
import type {
  AdminRentalDispute,
  RentalDisputeResolution,
} from "../api/orderApi";

const formatUserName = (
  user: AdminRentalDispute["order"]["buyer"]
) => user.displayName?.trim() || user.email;

const formatAmount = (amount: string | null) => {
  if (amount === null) return "No security deposit";

  return `$${Number(amount).toFixed(2)}`;
};

export const AdminRentalDisputesPage = () => {
  const disputesQuery =
    useAdminRentalDisputesQuery();

  const resolveDispute =
    useResolveRentalDisputeMutation();

  const [resolvingId, setResolvingId] =
    useState<string | null>(null);

  const resolve = async (
    disputeId: string,
    resolution: RentalDisputeResolution
  ) => {
    if (resolveDispute.isPending) return;

    const label =
      resolution === "RELEASE_DEPOSIT"
        ? "release the security deposit"
        : "capture the security deposit";

    const confirmed = window.confirm(
      `Are you sure you want to ${label}?`
    );

    if (!confirmed) return;

    setResolvingId(disputeId);

    try {
      await resolveDispute.mutateAsync({
        disputeId,
        resolution,
      });
    } catch {
      // Mutation hook displays the backend error.
    } finally {
      setResolvingId(null);
    }
  };

  if (disputesQuery.isLoading) {
    return (
      <section className="py-6">
        <p className="text-sm text-slate-500">
          Loading rental disputes...
        </p>
      </section>
    );
  }

  if (disputesQuery.isError) {
    return (
      <section className="py-6">
        <p
          role="alert"
          className="text-sm text-red-600"
        >
          Unable to load rental disputes.
        </p>
      </section>
    );
  }

  const disputes = disputesQuery.data ?? [];

  return (
    <section className="space-y-6 py-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Rental disputes
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Review unresolved rental disputes and
          determine how the security deposit should
          be settled.
        </p>
      </div>

      {disputes.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <p className="font-medium text-slate-800">
            No active rental disputes
          </p>

          <p className="mt-1 text-sm text-slate-500">
            There are currently no disputes requiring
            administrator review.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {disputes.map((dispute) => {
            const isResolving =
              dispute.status === "RESOLVING";
            const lockedResolution =
              isResolving ? dispute.resolution : null;

            const mutationPending =
              resolveDispute.isPending &&
              resolvingId === dispute.id;

            return (
              <article
                key={dispute.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-slate-900">
                      {dispute.order.product.title}
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Order {dispute.order.id}
                    </p>
                  </div>

                  <span
                    className={
                      isResolving
                        ? "rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700"
                        : "rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700"
                    }
                  >
                    {dispute.status}
                  </span>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div className="space-y-1">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Buyer
                    </p>

                    <p className="text-sm text-slate-800">
                      {formatUserName(
                        dispute.order.buyer
                      )}
                    </p>

                    <p className="text-xs text-slate-500">
                      {dispute.order.buyer.email}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Seller
                    </p>

                    <p className="text-sm text-slate-800">
                      {formatUserName(
                        dispute.order.seller
                      )}
                    </p>

                    <p className="text-xs text-slate-500">
                      {dispute.order.seller.email}
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-lg bg-slate-50 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Dispute
                  </p>

                  <p className="mt-2 font-medium text-slate-900">
                    {dispute.reason}
                  </p>

                  {dispute.details && (
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                      {dispute.details}
                    </p>
                  )}

                  <p className="mt-3 text-xs text-slate-500">
                    Opened by{" "}
                    {formatUserName(dispute.openedBy)}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      Security deposit
                    </p>

                    <p className="font-medium text-slate-800">
                      {formatAmount(
                        dispute.order
                          .rentalDepositAmount
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={
                        resolveDispute.isPending ||
                        lockedResolution === "CAPTURE_DEPOSIT"
                      }
                      isLoading={
                        mutationPending &&
                        resolveDispute.variables
                          ?.resolution ===
                          "RELEASE_DEPOSIT"
                      }
                      onClick={() =>
                        void resolve(
                          dispute.id,
                          "RELEASE_DEPOSIT"
                        )
                      }
                    >
                      {lockedResolution === "RELEASE_DEPOSIT"
                        ? "Retry Release Deposit"
                        : "Release Deposit"}
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={
                        resolveDispute.isPending ||
                        lockedResolution === "RELEASE_DEPOSIT" ||
                        dispute.order
                          .rentalDepositAmount ===
                          null ||
                        Number(
                          dispute.order
                            .rentalDepositAmount
                        ) <= 0
                      }
                      isLoading={
                        mutationPending &&
                        resolveDispute.variables
                          ?.resolution ===
                          "CAPTURE_DEPOSIT"
                      }
                      onClick={() =>
                        void resolve(
                          dispute.id,
                          "CAPTURE_DEPOSIT"
                        )
                      }
                    >
                      {lockedResolution === "CAPTURE_DEPOSIT"
                        ? "Retry Capture Deposit"
                        : "Capture Deposit"}
                    </Button>
                  </div>
                </div>

                {isResolving && (
                  <p className="mt-3 text-xs text-blue-600">
                    A resolution was already selected. You can retry the same
                    settlement action, but the resolution cannot be changed.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
