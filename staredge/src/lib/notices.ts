// Tenant-facing client for platform announcements / notifications and the
// product changelog. Talks to /api/notices and /api/changelog.
import { authHeaders, tryRefreshToken } from "./auth";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:5001/api";

export interface Notice {
  _id: string;
  title: string;
  body: string;
  type: "info" | "success" | "warning" | "release" | "maintenance";
  ctaLabel?: string;
  ctaHref?: string;
  pinned?: boolean;
  publishedAt: string;
}

export interface NoticesData {
  banners: Notice[];
  bell: Notice[];
  maintenance: { active: boolean; message?: string; until?: string | null };
}

async function get<T>(path: string, _retried = false): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { ...authHeaders() },
    credentials: "include",
    cache: "no-store",
  });
  if (res.status === 401 && !_retried) {
    const refreshed = await tryRefreshToken();
    if (refreshed) return get<T>(path, true);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) throw new Error(json.message || `Request failed (${res.status})`);
  return json.data as T;
}

export const getNotices = () => get<NoticesData>("/notices");
