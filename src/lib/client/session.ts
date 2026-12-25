import { isApp } from "./native";

/** The store apps keep their sign-in token on the device; the website uses an httpOnly cookie instead. */
const KEY = "session";
let cached: string | null | undefined;

export async function getToken(): Promise<string | null> {
  if (!isApp()) return null;
  if (cached !== undefined) return cached;
  const { Preferences } = await import("@capacitor/preferences");
  cached = (await Preferences.get({ key: KEY })).value;
  return cached;
}

export async function setToken(token: string | null): Promise<void> {
  if (!isApp()) return;
  cached = token;
  const { Preferences } = await import("@capacitor/preferences");
  await (token ? Preferences.set({ key: KEY, value: token }) : Preferences.remove({ key: KEY }));
}
