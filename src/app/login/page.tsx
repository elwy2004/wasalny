"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { LogoMark } from "@/components/Logo";
import { useApp } from "@/components/providers";
import { api } from "@/lib/client/api";
import { setToken } from "@/lib/client/session";

export default function LoginPage() {
  const { t, locale, refreshUser } = useApp();
  const router = useRouter();
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = mode === "signIn"
      ? await api<{ token?: string }>("/api/auth/login", { method: "POST", json: { email: form.email, password: form.password } })
      : await api<{ token?: string }>("/api/auth/register", { method: "POST", json: { ...form, locale } });
    setBusy(false);
    if (!res.success) return setError(res.error ?? t("error"));
    if (res.data?.token) await setToken(res.data.token);
    await refreshUser();
    // Only our own delete-account page asks to come back; never follow an arbitrary address.
    router.push(new URLSearchParams(window.location.search).get("next") === "/delete-account" ? "/delete-account" : "/profile");
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <AppShell title={t(mode)} back>
      <form onSubmit={submit} className="mx-auto max-w-sm space-y-3 p-6">
        <div className="mb-6 flex justify-center"><LogoMark size={56} /></div>
        {mode === "signUp" && (
          <label className="block text-sm font-medium">{t("name")}<input className="input mt-1" required minLength={2} value={form.name} onChange={set("name")} autoComplete="name" /></label>
        )}
        <label className="block text-sm font-medium">{t("email")}<input className="input mt-1" type="email" required value={form.email} onChange={set("email")} autoComplete="email" dir="ltr" /></label>
        <label className="block text-sm font-medium">{t("password")}<input className="input mt-1" type="password" required minLength={mode === "signUp" ? 8 : 1} value={form.password} onChange={set("password")} autoComplete={mode === "signUp" ? "new-password" : "current-password"} dir="ltr" /></label>
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{t(mode)}</button>
        {mode === "signUp" && (
          <p className="text-center text-xs leading-relaxed text-muted">
            {t("agreeTo")} <Link href="/terms" className="text-primary underline">{t("terms")}</Link> {t("and")} <Link href="/privacy" className="text-primary underline">{t("privacy")}</Link>
          </p>
        )}
        <p className="pt-2 text-center text-sm text-muted">
          {mode === "signIn" ? t("noAccount") : t("haveAccount")}{" "}
          <button type="button" onClick={() => setMode(mode === "signIn" ? "signUp" : "signIn")} className="font-semibold text-primary">
            {mode === "signIn" ? t("signUp") : t("signIn")}
          </button>
        </p>
      </form>
    </AppShell>
  );
}
