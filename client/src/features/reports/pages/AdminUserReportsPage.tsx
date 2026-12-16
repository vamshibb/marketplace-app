import { useState } from "react";

import { Button } from "../../../shared/ui/Button";
import {
  useAdminUserReportsQuery,
  useReviewUserReportMutation,
  useUpdateAdminUserStatusMutation,
} from "../hooks/useAdminUserReports";
import type {
  AdminUserReport,
  UserReportReviewStatus,
} from "../types";

const formatUserName = (
  user: AdminUserReport["reporter"],
) => user.displayName?.trim() || user.email;

export const AdminUserReportsPage = () => {
  const reportsQuery = useAdminUserReportsQuery();
  const reviewReport = useReviewUserReportMutation();
  const updateUserStatus = useUpdateAdminUserStatusMutation();

  const [reviewingId, setReviewingId] =
    useState<string | null>(null);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  const changeUserStatus = async (report: AdminUserReport) => {
    const user = report.reportedUser;
    if (updateUserStatus.isPending || reviewReport.isPending) return;
    const nextStatus = user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    const action = nextStatus === "SUSPENDED" ? "suspend" : "reactivate";
    if (!window.confirm(`Are you sure you want to ${action} ${formatUserName(user)}?`)) return;

    setUpdatingUserId(user.id);
    try {
      await updateUserStatus.mutateAsync({ userId: user.id, status: nextStatus });
    } catch {
      // Mutation hook displays the backend error.
    } finally {
      setUpdatingUserId(null);
    }
  };

  const review = async (
    reportId: string,
    status: UserReportReviewStatus,
  ) => {
    if (reviewReport.isPending || updateUserStatus.isPending) return;

    const action =
      status === "RESOLVED" ? "resolve" : "dismiss";

    const resolutionNote =
      window.prompt(
        `Optional note for this ${action} action:`,
      ) ?? undefined;

    if (resolutionNote === undefined) {
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this report?`,
    );

    if (!confirmed) return;

    setReviewingId(reportId);

    try {
      await reviewReport.mutateAsync({
        reportId,
        request: {
          status,
          resolutionNote:
            resolutionNote.trim() || undefined,
        },
      });
    } catch {
      // Mutation hook displays the backend error.
    } finally {
      setReviewingId(null);
    }
  };

  if (reportsQuery.isLoading) {
    return (
      <section className="py-6">
        <p className="text-sm text-slate-500">
          Loading user reports...
        </p>
      </section>
    );
  }

  if (reportsQuery.isError) {
    return (
      <section className="py-6">
        <p
          role="alert"
          className="text-sm text-red-600"
        >
          Unable to load user reports.
        </p>
      </section>
    );
  }

  const reports = reportsQuery.data ?? [];

  return (
    <section className="space-y-6 py-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          User reports
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Review reports submitted by marketplace users
          and resolve or dismiss them.
        </p>
      </div>

      {reports.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <p className="font-medium text-slate-800">
            No pending user reports
          </p>

          <p className="mt-1 text-sm text-slate-500">
            There are currently no reports requiring
            administrator review.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((report) => {
            const mutationPending =
              reviewReport.isPending &&
              reviewingId === report.id;
            const statusPending =
              updateUserStatus.isPending &&
              updatingUserId === report.reportedUser.id;

            return (
              <article
                key={report.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-slate-900">
                      {report.reason.replaceAll("_", " ")}
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Report {report.id}
                    </p>
                  </div>

                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                    {report.status}
                  </span>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div className="space-y-1">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Reporter
                    </p>

                    <p className="text-sm text-slate-800">
                      {formatUserName(report.reporter)}
                    </p>

                    <p className="text-xs text-slate-500">
                      {report.reporter.email}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Reported user
                    </p>

                    <p className="text-sm text-slate-800">
                      {formatUserName(report.reportedUser)}
                    </p>

                    <p className="text-xs text-slate-500">
                      {report.reportedUser.email}
                    </p>

                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                      report.reportedUser.status === "SUSPENDED"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-50 text-emerald-700"
                    }`}>
                      {report.reportedUser.status}
                    </span>
                  </div>
                </div>

                {report.details && (
                  <div className="mt-4 rounded-lg bg-slate-50 p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Details
                    </p>

                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                      {report.details}
                    </p>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <time
                    dateTime={report.createdAt}
                    className="text-xs text-slate-500"
                  >
                    {new Date(
                      report.createdAt,
                    ).toLocaleString()}
                  </time>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={reviewReport.isPending || updateUserStatus.isPending}
                      isLoading={statusPending}
                      onClick={() => void changeUserStatus(report)}
                    >
                      {report.reportedUser.status === "SUSPENDED" ? "Reactivate user" : "Suspend user"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={reviewReport.isPending || updateUserStatus.isPending}
                      isLoading={
                        mutationPending &&
                        reviewReport.variables?.request
                          .status === "DISMISSED"
                      }
                      onClick={() =>
                        void review(
                          report.id,
                          "DISMISSED",
                        )
                      }
                    >
                      Dismiss
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={reviewReport.isPending || updateUserStatus.isPending}
                      isLoading={
                        mutationPending &&
                        reviewReport.variables?.request
                          .status === "RESOLVED"
                      }
                      onClick={() =>
                        void review(
                          report.id,
                          "RESOLVED",
                        )
                      }
                    >
                      Resolve
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
