import { Capacitor } from "@capacitor/core";
import type { LatLng } from "@/lib/routing/types";

/**
 * One place for everything that differs between the website and the store apps.
 * Plugins load on demand, so the website never downloads them.
 */
export const isApp = (): boolean => Capacitor.isNativePlatform();

const POSITION_TIMEOUT_MS = 20_000;
const ALERT_VIBRATION = [250, 120, 250, 120, 400];

export type LocationError = "denied" | "unavailable";

const toError = (err: unknown): LocationError => {
  const e = err as { code?: number | string; message?: string };
  return e?.code === 1 || /denied|permission/i.test(e?.message ?? "") ? "denied" : "unavailable";
};

export async function getPosition(): Promise<{ position: LatLng } | { error: LocationError }> {
  const options = { enableHighAccuracy: true, timeout: POSITION_TIMEOUT_MS };
  try {
    if (isApp()) {
      const { Geolocation } = await import("@capacitor/geolocation");
      const { coords } = await Geolocation.getCurrentPosition(options);
      return { position: { lat: coords.latitude, lng: coords.longitude } };
    }
    if (!navigator.geolocation) return { error: "unavailable" };
    const pos = await new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, options));
    return { position: { lat: pos.coords.latitude, lng: pos.coords.longitude } };
  } catch (err) {
    return { error: toError(err) };
  }
}

/** True only when location was allowed before, so screens can use it without triggering a prompt. */
export async function locationGranted(): Promise<boolean> {
  try {
    if (isApp()) {
      const { Geolocation } = await import("@capacitor/geolocation");
      return (await Geolocation.checkPermissions()).location === "granted";
    }
    return (await navigator.permissions.query({ name: "geolocation" })).state === "granted";
  } catch {
    return false;
  }
}

/** Follows the position until the returned function is called. */
export async function watchPosition(onMove: (p: LatLng) => void, onError: (e: LocationError) => void): Promise<() => void> {
  const options = { enableHighAccuracy: true, maximumAge: 5_000, timeout: POSITION_TIMEOUT_MS };
  if (isApp()) {
    try {
      const { Geolocation } = await import("@capacitor/geolocation");
      const id = await Geolocation.watchPosition(options, (pos, err) => {
        if (pos) onMove({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        else if (err) onError(toError(err));
      });
      return () => void Geolocation.clearWatch({ id });
    } catch (err) {
      onError(toError(err));
      return () => undefined;
    }
  }
  if (!navigator.geolocation) {
    onError("unavailable");
    return () => undefined;
  }
  const id = navigator.geolocation.watchPosition(
    (pos) => onMove({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
    (err) => onError(toError(err)),
    options,
  );
  return () => navigator.geolocation.clearWatch(id);
}

export async function askToNotify(): Promise<boolean> {
  try {
    if (isApp()) {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      return (await LocalNotifications.requestPermissions()).display === "granted";
    }
    if (!("Notification" in window)) return false;
    return (Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission) === "granted";
  } catch {
    return false;
  }
}

/** Android and iOS identify notifications by a 32-bit integer. */
function notificationId(key: string): number {
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(hash) || 1;
}

/** Buzzes the phone and shows a notification; used when it's time to get off. */
export async function alertRider(key: string, body: string): Promise<void> {
  try {
    if (isApp()) {
      const [{ Haptics }, { LocalNotifications }] = await Promise.all([import("@capacitor/haptics"), import("@capacitor/local-notifications")]);
      await Haptics.vibrate({ duration: 900 });
      await LocalNotifications.schedule({ notifications: [{ id: notificationId(key), title: "وصلني WASALNY", body }] });
      return;
    }
    navigator.vibrate?.(ALERT_VIBRATION);
    if ("Notification" in window && Notification.permission === "granted") new Notification("WASALNY", { body, tag: key });
  } catch {
    // The on-screen banner still tells the rider; a blocked notification must not stop the trip.
  }
}

/** Schedules a reminder the phone delivers even if the app is closed. Returns false if not allowed. */
export async function scheduleReminder(key: string, at: Date, title: string, body: string): Promise<boolean> {
  if (!isApp() || !(await askToNotify())) return false;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    await LocalNotifications.schedule({ notifications: [{ id: notificationId(key), title, body, schedule: { at, allowWhileIdle: true } }] });
    return true;
  } catch {
    return false;
  }
}

/** Keeps the screen on during a trip. Returns a function that lets it sleep again. */
export async function keepAwake(): Promise<() => void> {
  try {
    if (isApp()) {
      const { KeepAwake } = await import("@capacitor-community/keep-awake");
      await KeepAwake.keepAwake();
      return () => void KeepAwake.allowSleep().catch(() => undefined);
    }
    const lock = await navigator.wakeLock.request("screen");
    return () => void lock.release().catch(() => undefined);
  } catch {
    return () => undefined;
  }
}

/** Opens the share sheet. "copied" means there was none and the text went to the clipboard. */
export async function shareText(title: string, text: string, url: string): Promise<"shared" | "copied" | "cancelled"> {
  try {
    if (isApp()) {
      const { Share } = await import("@capacitor/share");
      await Share.share({ title, text, url });
      return "shared";
    }
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return "shared";
    }
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return "copied";
  } catch {
    return "cancelled";
  }
}

/** Android back button and hiding the launch screen. Returns a cleanup function. */
export async function startAppShell(): Promise<() => void> {
  if (!isApp()) return () => undefined;
  const [{ App }, { SplashScreen }] = await Promise.all([import("@capacitor/app"), import("@capacitor/splash-screen")]);
  const back = await App.addListener("backButton", ({ canGoBack }) => {
    if (canGoBack && window.location.pathname !== "/") window.history.back();
    else void App.exitApp();
  });
  await SplashScreen.hide();
  return () => void back.remove();
}
