import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { authApi } from "../api/auth";
import { getToken, loadToken, saveToken, setUnauthorizedHandler } from "../api/client";
import { storage, USER_KEY } from "../utils/storage";
import { t } from "../utils/strings";
import { useToast } from "./ToastContext";

const AuthContext = createContext(null);

// Where each role lands after signing in.
export const homeFor = (user) => (user?.role === "cdc" ? "/cdc" : "/home");

export function AuthProvider({ children }) {
  const toast = useToast();
  const [user, setUser] = useState(null);
  // True until the stored session has been read (and, without a cached user, checked).
  const [booting, setBooting] = useState(true);
  // The latest user, for callbacks registered once (401 handler, app-foreground refresh).
  const userRef = useRef(null);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const logout = useCallback(async () => {
    setUser(null);
    await Promise.all([saveToken(null), storage.remove(USER_KEY)]);
  }, []);

  // Keep the last signed-in user so the next launch shows the app at once.
  useEffect(() => {
    if (user) storage.set(USER_KEY, user);
  }, [user]);

  const startSession = useCallback(async (tokenResponse) => {
    await saveToken(tokenResponse.access_token);
    setUser(tokenResponse.user);
    return tokenResponse.user;
  }, []);

  const login = useCallback(
    async (identifier, password) => startSession(await authApi.login(identifier, password)),
    [startSession],
  );

  const register = useCallback(async (data) => startSession(await authApi.register(data)), [startSession]);

  const refreshUser = useCallback(async () => {
    const fresh = await authApi.me();
    setUser(fresh);
    return fresh;
  }, []);

  // The server rejected the session (expired token, or the CDC rejected the account).
  useEffect(() => {
    setUnauthorizedHandler((message) => {
      if (!userRef.current) return;
      logout();
      toast.error(message || t("auth.signedOut"));
    });
    return () => setUnauthorizedHandler(null);
  }, [logout, toast]);

  // Restore the session on launch. With a cached user the app shows at once and /auth/me
  // only refreshes it. Sign out only when the server rejects the session, not when it is
  // unreachable, so a network blip doesn't log people out.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await loadToken();
      if (!token) {
        if (!cancelled) setBooting(false);
        return;
      }
      const cached = await storage.get(USER_KEY);
      if (cancelled) return;
      if (cached) {
        setUser(cached);
        setBooting(false);
      }
      try {
        const fresh = await authApi.me();
        if (!cancelled && getToken() === token) setUser(fresh);
      } catch (error) {
        if (!cancelled && getToken() === token && (!cached || error.status === 401 || error.status === 403)) {
          await logout();
        }
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [logout]);

  // Coming back to the app refreshes the account, so a pending alumnus sees the
  // verification as soon as the CDC approves it.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && userRef.current && getToken()) refreshUser().catch(() => {});
    });
    return () => subscription.remove();
  }, [refreshUser]);

  const value = useMemo(
    () => ({
      user,
      booting,
      isCdc: user?.role === "cdc",
      isVerified: user?.status === "verified",
      login,
      register,
      logout,
      refreshUser,
      setUser,
    }),
    [user, booting, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
