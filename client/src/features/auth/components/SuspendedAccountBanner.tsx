import type { ReactElement } from "react";

import { useCurrentUserQuery } from "../hooks/useCurrentUserQuery";

export const SuspendedAccountBanner = (): ReactElement | null => {
  const { data: currentUser } = useCurrentUserQuery();

  if (currentUser?.status !== "SUSPENDED") return null;

  return (
    <aside aria-label="Account status" className="w-full border-b border-amber-200 bg-amber-50 text-amber-950">
      <div className="mx-auto max-w-7xl px-6 py-3 text-sm">
        <p className="font-semibold">Your account is suspended. Marketplace actions are currently unavailable.</p>
        <p>You can still view your account history and notifications.</p>
      </div>
    </aside>
  );
};
