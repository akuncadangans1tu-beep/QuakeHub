"use client";

import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import type { QuakeFeed } from "./types";

export const FEED_REFRESH_MS = 60_000;

async function fetcher(url: string): Promise<QuakeFeed> {
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `HTTP ${res.status}`);
  }
  return (await res.json()) as QuakeFeed;
}

export function useFeed() {
  const { data, error, isLoading, isValidating, mutate } = useSWR<QuakeFeed>(
    "/api/feed",
    fetcher,
    {
      refreshInterval: FEED_REFRESH_MS,
      revalidateOnFocus: true,
      keepPreviousData: true,
      dedupingInterval: 10_000,
    },
  );

  return {
    feed: data,
    error: error as Error | undefined,
    isLoading,
    isValidating,
    refresh: () => mutate(),
  };
}

/** True setelah komponen ter-mount di klien — untuk menghindari hydration mismatch. */
export function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

/** Jam "sekarang" yang terus diperbarui, dipakai untuk label relatif. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Deteksi preferensi reduced motion. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/** Simpan state filter di localStorage supaya bertahan saat reload. */
export function usePersistentState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const loaded = useRef(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) setValue(JSON.parse(raw) as T);
    } catch {
      /* abaikan */
    } finally {
      loaded.current = true;
    }
  }, [key]);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* abaikan */
    }
  }, [key, value]);

  return [value, setValue] as const;
}
