"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { LogoMark } from "./Logo";

const SPLASH_KEY = "wasalny:splash";
const SPLASH_MS = 1400;
const FADE_MS = 400;

let decision: boolean | null = null;

/** Decided once per page load: show only on the first visit of the browser session. */
function shouldShow(): boolean {
  if (decision !== null) return decision;
  try {
    decision = sessionStorage.getItem(SPLASH_KEY) !== "1";
    sessionStorage.setItem(SPLASH_KEY, "1");
  } catch {
    decision = false;
  }
  return decision;
}

const noopSubscribe = () => () => {};

/** Shown over the already-rendered home screen. */
export function Splash() {
  const show = useSyncExternalStore(noopSubscribe, shouldShow, () => false);
  const [phase, setPhase] = useState<"in" | "leaving" | "gone">("in");

  useEffect(() => {
    if (!show) return;
    const leave = setTimeout(() => setPhase("leaving"), SPLASH_MS);
    const hide = setTimeout(() => setPhase("gone"), SPLASH_MS + FADE_MS);
    return () => {
      clearTimeout(leave);
      clearTimeout(hide);
    };
  }, [show]);

  if (!show || phase === "gone") return null;
  return (
    <div
      className={`fixed inset-0 z-[1000] flex flex-col items-center justify-center bg-primary text-white transition-opacity duration-400 ${phase === "leaving" ? "opacity-0" : "opacity-100"}`}
      role="status"
      aria-label="WASALNY"
    >
      <div className="animate-rise"><LogoMark size={84} /></div>
      <h1 className="mt-5 text-4xl font-bold animate-rise" style={{ animationDelay: "120ms" }}>وصلني</h1>
      <p className="mt-1 text-lg font-medium text-white/90 animate-rise" style={{ animationDelay: "220ms" }}>كل الطرق توصلك</p>
      <p className="text-sm text-white/70 animate-rise" style={{ animationDelay: "300ms" }}>Every Route Takes You There</p>
      <svg width="160" height="12" viewBox="0 0 160 12" className="mt-8" aria-hidden>
        <path d="M4 6 H156" stroke="#ffffff33" strokeWidth="4" strokeLinecap="round" />
        <path d="M4 6 H156" stroke="#FF9F43" strokeWidth="4" strokeLinecap="round" strokeDasharray="120" style={{ animation: "road 1.2s ease-out both" }} />
      </svg>
    </div>
  );
}
