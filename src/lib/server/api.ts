import { NextResponse } from "next/server";
import type { z } from "zod";

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export function ok<T>(data: T, init?: ResponseInit): NextResponse<ApiResponse<T>> {
  return NextResponse.json({ success: true, data }, init);
}

export function fail(error: string, status = 400): NextResponse<ApiResponse<never>> {
  return NextResponse.json({ success: false, error }, { status });
}

export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export async function parseBody<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new HttpError(400, `${first.path.join(".") || "body"}: ${first.message}`);
  }
  return parsed.data;
}

/** Wraps a route handler: maps HttpError to its status and logs anything unexpected. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response> | Response) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof HttpError) return fail(err.message, err.status);
      console.error("[wasalny] unhandled API error", err);
      return fail("Something went wrong. Please try again.", 500);
    }
  };
}

const buckets = new Map<string, { count: number; resetAt: number }>();

/** Fixed-window in-memory rate limit. Swap for Redis when running more than one instance. */
export function rateLimit(req: Request, scope: string, limit: number, windowMs: number): void {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = `${scope}:${ip}`;
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  if (bucket.count >= limit) throw new HttpError(429, "Too many requests. Please wait a moment.");
  buckets.set(key, { ...bucket, count: bucket.count + 1 });
}
