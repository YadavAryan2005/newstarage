// Auth client for the Staredge dashboard. Mirrors the mainstaredge auth flow:
//  - cookie-based JWT on the backend (access + refresh)
//  - the access/refresh tokens are also returned in the body and cached in
//    localStorage so requests can attach an Authorization: Bearer header.
const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:5001/api";

export interface AuthUser {
  _id: string;
  email: string;
  role: string;
  companyName?: string;
  name?: string;
  phone?: string;
  city?: string;
  state?: string;
  epcType?: string;
  servicesOffered?: string;
  verificationStatus?: "pending" | "approved" | "rejected";
  accountStatus?: "active" | "suspended";
  plan?: "free" | "trial" | "pro" | "enterprise";
  lastLoginAt?: string | null;
  lastActiveAt?: string | null;
}

export interface RegisterPayload {
  companyName: string;
  name?: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
  city?: string;
  state?: string;
  epcType?: string;
  servicesOffered?: string;
}

export interface ProfilePayload {
  companyName?: string;
  name?: string;
  phone?: string;
  city?: string;
  state?: string;
  epcType?: string;
  servicesOffered?: string;
}

const ACCESS_KEY = "accessToken";
const REFRESH_KEY = "refreshToken";
const USER_KEY = "user";

/** Client-side keys used for the session (cleared on logout). */
export const AUTH_STORAGE_KEYS = [ACCESS_KEY, REFRESH_KEY, USER_KEY] as const;

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_KEY);
}

/** Authorization header for API calls (empty object when logged out). */
export function authHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function cacheTokens(accessToken?: string, refreshToken?: string) {
  if (typeof window === "undefined") return;
  if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearAuthStorage(): void {
  if (typeof window === "undefined") return;
  AUTH_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
}

interface AuthResponse {
  success: boolean;
  message?: string;
  user: AuthUser;
  accessToken?: string;
  refreshToken?: string;
}

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
      ...(options.headers || {}),
    },
    credentials: "include", // send/receive the auth cookies
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    const err = new Error(json.message || `Request failed (${res.status})`);
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  return json as T;
}

export const authApi = {
  async login(data: { email: string; password: string }): Promise<AuthUser> {
    const res = await requestJson<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    });
    cacheTokens(res.accessToken, res.refreshToken);
    return res.user;
  },

  async register(data: RegisterPayload): Promise<AuthUser> {
    const res = await requestJson<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    });
    cacheTokens(res.accessToken, res.refreshToken);
    return res.user;
  },

  // Registration OTP: request a code, then verify it before creating the account.
  async sendOtp(email: string): Promise<{ message: string; devOtp?: string }> {
    return requestJson<{ success: boolean; message: string; devOtp?: string }>("/auth/send-otp", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  async verifyOtp(email: string, otp: string): Promise<void> {
    await requestJson("/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ email, otp }),
    });
  },

  async getMe(): Promise<AuthUser> {
    const res = await requestJson<{ success: boolean; user: AuthUser }>("/auth/me");
    return res.user;
  },

  async updateProfile(data: ProfilePayload): Promise<AuthUser> {
    const res = await requestJson<{ success: boolean; user: AuthUser }>("/auth/me", {
      method: "PUT",
      body: JSON.stringify(data),
    });
    return res.user;
  },

  async logout(): Promise<void> {
    try {
      await requestJson("/auth/logout", { method: "POST" });
    } finally {
      clearAuthStorage();
    }
  },
};

/**
 * Attempt to refresh the access token once (used by dashboardApi on a 401).
 * Returns true if a new token was obtained.
 */
export async function tryRefreshToken(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  try {
    const res = await fetch(`${BASE_URL}/auth/refresh-token`, {
      method: "POST",
      credentials: "include",
      headers: refreshToken ? { "x-refresh-token": refreshToken } : {},
    });
    if (!res.ok) throw new Error("refresh failed");
    const json = await res.json();
    cacheTokens(json.accessToken, json.refreshToken);
    return Boolean(json.accessToken);
  } catch {
    clearAuthStorage();
    return false;
  }
}
