import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authService } from "../api/services";
import { tokenStore } from "../api/client";

const AuthContext = createContext(null);

export const HOME_BY_ROLE = { admin: "/admin", organizer: "/organizer", member: "/member" };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(authService.hasToken());

  const refreshUser = useCallback(async () => {
    if (!authService.hasToken()) {
      setUser(null);
      setChecking(false);
      return null;
    }
    try {
      const me = await authService.me();
      setUser(me);
      return me;
    } catch {
      tokenStore.clear();
      setUser(null);
      return null;
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const onUnauthorized = () => {
      tokenStore.clear();
      setUser(null);
    };
    window.addEventListener("cf:unauthorized", onUnauthorized);
    return () => window.removeEventListener("cf:unauthorized", onUnauthorized);
  }, []);

  const value = useMemo(
    () => ({
      user,
      checking,
      async login(email, password) {
        const u = await authService.login(email, password);
        setUser(u);
        return u;
      },
      async register(payload) {
        const u = await authService.register(payload);
        setUser(u);
        return u;
      },
      async logout() {
        await authService.logout().catch(() => {});
        setUser(null);
      },
      refreshUser,
    }),
    [user, checking, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
