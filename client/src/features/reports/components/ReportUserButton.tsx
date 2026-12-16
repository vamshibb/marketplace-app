import { useState, type ReactElement } from "react";

import { Button } from "../../../shared/ui/Button";
import { useCreateUserReportMutation } from "../hooks/useCreateUserReportMutation";
import type { UserReportReason } from "../types";
import { useRequireActiveAccount, useRequireAuthentication } from "../../auth";

interface ReportUserButtonProps {
    userId: string;
    userLabel?: string;
    triggerVariant?: "button" | "menu";
}

export const ReportUserButton = ({
    userId,
    userLabel,
    triggerVariant = "button",
}: ReportUserButtonProps): ReactElement => {
    const [open, setOpen] = useState(false);
    const [reason, setReason] =
        useState<UserReportReason>("HARASSMENT");
    const [details, setDetails] = useState("");

    const reportUser = useCreateUserReportMutation();
    const requireAuthentication = useRequireAuthentication();
    const requireActiveAccount = useRequireActiveAccount();

    const handleClose = () => {
        if (reportUser.isPending) return;

        setOpen(false);
        setReason("HARASSMENT");
        setDetails("");
    };

    const handleSubmit = () => {
        if (!requireActiveAccount()) return;
        reportUser.mutate(
            {
                reportedUserId: userId,
                reason,
                details: details.trim() || undefined,
            },
            {
                onSuccess: () => {
                    handleClose();
                },
            },
        );
    };

    return (
        <>
            <button
                type="button"
                onClick={() => {
                    if (!requireAuthentication()) {
                        return;
                    }
                    if (!requireActiveAccount()) return;

                    setOpen(true);
                }}
                className={
                    triggerVariant === "menu"
                        ? "block w-full rounded px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                        : "inline-flex min-h-11 items-center justify-center rounded-lg border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                }
            >
                Report user
            </button>

            {open && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="report-user-title"
                >
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                        <h2
                            id="report-user-title"
                            className="text-lg font-semibold text-slate-900"
                        >
                            Report user
                        </h2>

                        {userLabel && (
                            <p className="mt-1 text-sm text-slate-500">
                                Reporting {userLabel}
                            </p>
                        )}

                        <div className="mt-5 space-y-4">
                            <div>
                                <label
                                    htmlFor="report-reason"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Reason
                                </label>

                                <select
                                    id="report-reason"
                                    value={reason}
                                    onChange={(event) =>
                                        setReason(
                                            event.target.value as UserReportReason,
                                        )
                                    }
                                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                                >
                                    <option value="HARASSMENT">
                                        Harassment
                                    </option>
                                    <option value="FRAUD">
                                        Fraud
                                    </option>
                                    <option value="SPAM">
                                        Spam
                                    </option>
                                    <option value="INAPPROPRIATE_CONTENT">
                                        Inappropriate content
                                    </option>
                                    <option value="OTHER">
                                        Other
                                    </option>
                                </select>
                            </div>

                            <div>
                                <label
                                    htmlFor="report-details"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Details
                                </label>

                                <textarea
                                    id="report-details"
                                    value={details}
                                    onChange={(event) =>
                                        setDetails(event.target.value)
                                    }
                                    maxLength={1000}
                                    rows={4}
                                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                                    placeholder="Add any helpful context"
                                />
                            </div>
                        </div>

                        <div className="mt-6 flex justify-end gap-2">
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={reportUser.isPending}
                                onClick={handleClose}
                            >
                                Cancel
                            </Button>

                            <Button
                                type="button"
                                disabled={reportUser.isPending}
                                onClick={handleSubmit}
                            >
                                {reportUser.isPending
                                    ? "Submitting..."
                                    : "Submit report"}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};
