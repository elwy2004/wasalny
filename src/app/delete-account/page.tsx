"use client";

import Link from "next/link";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/providers";
import { api } from "@/lib/client/api";
import { setToken } from "@/lib/client/session";

/** Reached from Profile, and linked from the store listings so people can delete without the app. */
export default function DeleteAccountPage() {
  const { t, user, userLoaded, refreshUser } = useApp();
  const [password, setPassword] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("busy");
    setError(null);
    const res = await api("/api/auth/me", { method: "DELETE", json: { password } });
    if (!res.success) {
      setState("idle");
      return setError(res.error ?? t("error"));
    }
    await setToken(null);
    await refreshUser();
    setState("done");
  };

  return (
    <AppShell title={t("deleteAccount")} back>
      <div className="space-y-4 p-5">
        {state === "done" ? (
          <p role="status" className="font-semibold">{t("deleteDone")}</p>
        ) : (
          <>
            <p className="text-sm leading-relaxed text-muted">{t("deleteExplain")}</p>
            {userLoaded && !user && <Link href="/login?next=/delete-account" className="btn-primary w-full">{t("deleteSignIn")}</Link>}
            {user && (
              <form onSubmit={submit} className="space-y-3">
                <p className="text-sm">{t("deleteAs")} <b dir="ltr">{user.email}</b></p>
                <label className="block text-sm font-medium">{t("password")}
                  <input className="input mt-1" type="password" required autoComplete="current-password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
                </label>
                {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
                <button disabled={state === "busy"} className="w-full rounded-xl bg-rose-600 px-4 py-3 font-semibold text-white disabled:opacity-50">{t("deleteForever")}</button>
              </form>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
