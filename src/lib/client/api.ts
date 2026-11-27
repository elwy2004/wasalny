export interface ApiResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/** fetch wrapper for our own API; always resolves, never throws. */
export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<ApiResult<T>> {
  try {
    const { json, ...rest } = init ?? {};
    const res = await fetch(url, {
      ...rest,
      headers: json !== undefined ? { "Content-Type": "application/json", ...rest.headers } : rest.headers,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
    const body = (await res.json()) as ApiResult<T>;
    return body;
  } catch {
    return { success: false, error: "network" };
  }
}
