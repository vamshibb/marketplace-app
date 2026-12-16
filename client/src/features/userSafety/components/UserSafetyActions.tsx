import { useEffect, useId, useRef, useState, type ReactElement } from "react";
import { ChevronDown } from "lucide-react";

import { useAuthStore, useRequireActiveAccount, useRequireAuthentication } from "../../auth";
import { ReportUserButton } from "../../reports";
import {
  useBlockUserMutation,
  useUnblockUserMutation,
  useUserBlockStatusQuery,
} from "../../blocks/hooks/useUserBlock";

interface UserSafetyActionsProps {
  userId: string;
  userLabel?: string;
  compact?: boolean;
}

export const UserSafetyActions = ({
  userId,
  userLabel,
  compact = false,
}: UserSafetyActionsProps): ReactElement => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;

    // The report dialog is mounted inside the dropdown and owns dismissal while open.
    const reporting = () => containerRef.current?.querySelector('[role="dialog"]');

    const handleOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target) && !reporting()) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || reporting()) return;
      setOpen(false);
      triggerRef.current?.focus();
    };

    document.addEventListener("click", handleOutsideClick, true);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("click", handleOutsideClick, true);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const isAuthenticated = useAuthStore((state) => Boolean(state.token));
  const requireAuthentication = useRequireAuthentication();
  const requireActiveAccount = useRequireActiveAccount();
  const blockStatus = useUserBlockStatusQuery(userId, isAuthenticated);

  const blockUser =
    useBlockUserMutation(userId);

  const unblockUser =
    useUnblockUserMutation(userId);

  const isBlocked = isAuthenticated && Boolean(blockStatus.data?.blockedByMe);

  const mutationPending =
    blockUser.isPending || unblockUser.isPending;

  const handleBlockToggle = async () => {
    if (mutationPending || !requireAuthentication() || !requireActiveAccount()) return;

    const label = userLabel ?? "this user";
    const prompt = isBlocked
      ? `Unblock ${label}?`
      : `Block ${label}? You will no longer be able to message each other.`;
    if (!window.confirm(prompt)) return;

    const mutation = isBlocked ? unblockUser : blockUser;
    try {
      await mutation.mutateAsync();
    } catch {
      // The mutation hook displays the error. Leave the menu open for retry.
      return;
    }

    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={compact ? "Safety actions" : undefined}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className={`inline-flex items-center justify-center border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
          compact ? "h-7 w-10 rounded-md align-top" : "min-h-11 rounded-lg px-4"
        }`}
        onClick={() => setOpen((current) => !current)}
      >
        {compact ? <ChevronDown aria-hidden="true" className="size-4" /> : "Safety"}
      </button>

      {open && (
        <div id={panelId} className="absolute right-0 top-full z-30 mt-2 min-w-44 rounded-lg border border-slate-200 bg-white p-1 text-left shadow-lg">
          <button
            type="button"
            disabled={
              (isAuthenticated && blockStatus.isPending) ||
              mutationPending
            }
            onClick={() => void handleBlockToggle()}
            className="block w-full rounded px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {isBlocked
              ? "Unblock user"
              : "Block user"}
          </button>

          <ReportUserButton
            triggerVariant="menu"
            userId={userId}
            userLabel={userLabel}
          />
        </div>
      )}
    </div>
  );
};
