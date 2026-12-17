import { useCallback, useMemo, useState } from "react";
import { openingsApi } from "../api/openings";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { t } from "../utils/strings";

// Apply (with a resume) / withdraw for CDC openings, shared by Home, Openings and Opening detail.
// apply(opening) opens the resume sheet: render <ApplyResumeSheet {...sheet} /> on the screen.
export function useApply(onUpdated) {
  const { isVerified } = useAuth();
  const toast = useToast();
  const [busyId, setBusyId] = useState(null);
  const [applyingTo, setApplyingTo] = useState(null);

  const apply = useCallback(
    (opening) => {
      if (!isVerified) {
        toast.error(t("pending.notVerifiedToast"));
        return;
      }
      setApplyingTo(opening);
    },
    [isVerified, toast],
  );

  const withdraw = useCallback(
    async (opening) => {
      if (!isVerified) {
        toast.error(t("pending.notVerifiedToast"));
        return;
      }
      setBusyId(opening.id);
      try {
        onUpdated?.(await openingsApi.withdraw(opening.id));
        toast.success(t("openings.withdrawnToast"));
      } catch (error) {
        toast.error(error.message);
      } finally {
        setBusyId(null);
      }
    },
    [isVerified, onUpdated, toast],
  );

  const sheet = useMemo(
    () => ({
      opening: applyingTo,
      onClose: () => setApplyingTo(null),
      onApplied: (opening) => onUpdated?.({ ...opening, has_applied: true }),
    }),
    [applyingTo, onUpdated],
  );

  return { busyId, apply, withdraw, sheet };
}
