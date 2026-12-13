import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { t } from "../utils/strings";

// "Check again" for a pending alumnus: re-reads the account and says whether it is verified yet.
export function usePendingCheck() {
  const { refreshUser } = useAuth();
  const toast = useToast();
  const [checking, setChecking] = useState(false);

  const check = async () => {
    setChecking(true);
    try {
      const fresh = await refreshUser();
      if (fresh.status === "verified") toast.success(t("pending.nowVerified"));
      else toast.info(t("pending.stillPending"));
    } catch (error) {
      toast.error(error.message);
    } finally {
      setChecking(false);
    }
  };

  return { check, checking };
}
