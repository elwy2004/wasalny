"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { api } from "./api";

const noopSubscribe = () => () => {};

/** False during SSR and hydration, true afterwards. Lets render read browser-only storage safely. */
export function useMounted(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

interface ApiDataState<T> {
  key: string;
  data: T | null;
  error: string | null;
}

export interface ApiData<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => void;
}

/** GETs one of our API endpoints; pass null to skip. reload() refetches after a mutation. */
export function useApiData<T>(url: string | null): ApiData<T> {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<ApiDataState<T> | null>(null);
  const key = `${url}#${version}`;

  useEffect(() => {
    if (!url) return;
    let alive = true;
    api<T>(url).then((res) => {
      if (alive) setState({ key, data: res.success ? (res.data ?? null) : null, error: res.success ? null : (res.error ?? "error") });
    });
    return () => {
      alive = false;
    };
  }, [url, key]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = state?.key === key ? state : null;
  return {
    // Keep showing the previous data while a reload is in flight.
    data: current?.data ?? state?.data ?? null,
    error: current?.error ?? null,
    loading: Boolean(url) && !current,
    reload,
  };
}
