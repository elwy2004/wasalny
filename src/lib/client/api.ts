import { isApp } from "./native";
import { getToken } from "./session";

export interface ApiResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/** Empty on the website (same origin); the live site's address inside the store apps. */
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "";
/** Public address for links people share, which must work outside the app. */
export const siteUrl = (): string => API_BASE || window.location.origin;

const REQUEST_TIMEOUT_MS = 20_000;

async function appHeaders(): Promise<Record<string, string>> {
  if (!isApp()) return {};
  const token = await getToken();
  return { "X-Wasalny-Client": "app", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

/**
 * fetch wrapper for our own API; always resolves, never throws. Without a connection,
 * trip planning and station search are answered from the metro data kept on the device.
 */
export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<ApiResult<T>> {
  const { json, ...rest } = init ?? {};
  try {
    const res = await fetch(`${API_BASE}${url}`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      ...rest,
      headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...(await appHeaders()), ...(rest.headers as Record<string, string>) },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
    return (await res.json()) as ApiResult<T>;
  } catch {
    const { answerOffline } = await import("@/lib/offline/client");
    const data = await answerOffline(url, json);
    return data === null ? { success: false, error: "network" } : { success: true, data: data as T };
  }
}
