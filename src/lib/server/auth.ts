import { cookies, headers } from "next/headers";
import { jwtVerify, SignJWT } from "jose";
import { getDb } from "@/lib/db";
import { HttpError } from "./api";

export const SESSION_COOKIE = "wasalny_session";
const SESSION_DAYS = 30;

export interface SessionUser {
  id: number;
  email: string;
  name: string;
  role: "user" | "admin";
  locale: "ar" | "en";
  notifyDisruptions: boolean;
}

function secret(): Uint8Array {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new Error("JWT_SECRET must be set to at least 32 characters");
  return new TextEncoder().encode(value);
}

/** Sent by the store apps, which keep the token themselves instead of using a cookie. */
export const APP_CLIENT_HEADER = "x-wasalny-client";

/** Signs the rider in. Browsers get an httpOnly cookie; the store apps get the token to return to them. */
export async function createSession(userId: number): Promise<string | null> {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
  if ((await headers()).get(APP_CLIENT_HEADER) === "app") return token;
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 3600,
  });
  return null;
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

interface UserRow {
  id: number;
  email: string;
  name: string;
  role: "user" | "admin";
  locale: "ar" | "en";
  notify_disruptions: number;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const bearer = (await headers()).get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  const token = bearer ?? (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const db = await getDb();
    const row = await db.get<UserRow>("SELECT id, email, name, role, locale, notify_disruptions FROM users WHERE id = ?", Number(payload.sub));
    if (!row) return null;
    return { ...row, notifyDisruptions: row.notify_disruptions === 1 };
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "Please sign in first");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin") throw new HttpError(403, "Admins only");
  return user;
}
