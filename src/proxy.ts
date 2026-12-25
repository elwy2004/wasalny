import { NextResponse, type NextRequest } from "next/server";

/** Where the store apps' bundled screens run: Android WebView and iOS WKWebView. */
const APP_ORIGINS = new Set(["https://localhost", "capacitor://localhost"]);

const CORS_HEADERS = {
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Wasalny-Client",
  "Access-Control-Max-Age": "86400",
};

/**
 * Lets the store apps call the public API. They authenticate with a bearer token, so
 * cookies are never allowed cross-origin. Admin and cron routes stay same-origin only.
 */
export function proxy(req: NextRequest): NextResponse {
  const origin = req.headers.get("origin") ?? "";
  const allowed = APP_ORIGINS.has(origin) && !/^\/api\/(admin|cron)(\/|$)/.test(req.nextUrl.pathname);
  if (!allowed) return NextResponse.next();
  const headers = { ...CORS_HEADERS, "Access-Control-Allow-Origin": origin, Vary: "Origin" };
  if (req.method === "OPTIONS") return new NextResponse(null, { status: 204, headers });
  const res = NextResponse.next();
  for (const [k, v] of Object.entries(headers)) res.headers.set(k, v);
  return res;
}

export const config = { matcher: "/api/:path*" };
