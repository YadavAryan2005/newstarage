"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import {
  authApi,
  getToken,
  clearAuthStorage,
  type AuthUser,
  type RegisterPayload,
  type ProfilePayload,
} from "@/lib/auth";

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  login: (data: { email: string; password: string }) => Promise<AuthUser>;
  register: (data: RegisterPayload) => Promise<AuthUser>;
  updateProfile: (data: ProfilePayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // On mount, if we have a cached token, resolve the current user.
  useEffect(() => {
    void (async () => {
      if (!getToken()) {
        setLoading(false);
        return;
      }
      try {
        setUser(await authApi.getMe());
      } catch {
        clearAuthStorage();
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = useCallback(async (data: { email: string; password: string }) => {
    const u = await authApi.login(data);
    setUser(u);
    return u;
  }, []);

  const register = useCallback(async (data: RegisterPayload) => {
    const u = await authApi.register(data);
    setUser(u);
    return u;
  }, []);

  const updateProfile = useCallback(async (data: ProfilePayload) => {
    const u = await authApi.updateProfile(data);
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      clearAuthStorage();
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, updateProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
