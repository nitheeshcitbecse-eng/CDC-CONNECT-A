import { useCallback, useState } from "react";
import { openingsApi } from "../api/openings";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { t } from "../utils/strings";

// Apply / withdraw for CDC openings, shared by Home, Openings and Opening detail.
export function useApply(onUpdated) {
  const { isVerified } = useAuth();
  const toast = useToast();
  const [busyId, setBusyId] = useState(null);

  const run = useCallback(
    async (opening, action) => {
      if (!isVerified) {
        toast.error(t("pending.notVerifiedToast"));
        return;
      }
      setBusyId(opening.id);
      try {
        const updated = action === "apply" ? await openingsApi.apply(opening.id) : await openingsApi.withdraw(opening.id);
        onUpdated?.(updated);
        toast.success(action === "apply" ? t("openings.appliedToast") : t("openings.withdrawnToast"));
      } catch (error) {
        toast.error(error.message);
      } finally {
        setBusyId(null);
      }
    },
    [isVerified, onUpdated, toast],
  );

  return {
    busyId,
    apply: useCallback((opening) => run(opening, "apply"), [run]),
    withdraw: useCallback((opening) => run(opening, "withdraw"), [run]),
  };
}
