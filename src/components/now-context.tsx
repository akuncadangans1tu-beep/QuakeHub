"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { staticSnapshot } from "@/lib/load";

/**
 * Satu sumber "sekarang" untuk seluruh pohon komponen.
 *
 * Nilai awalnya `null` supaya render pertama (SSR & hidrasi) identik: label
 * relatif memakai jam feed, bukan jam dinding. Setelah mount, jam berjalan
 * tiap 15 detik. Tanpa ini, label seperti "22 menit lalu" atau angka "dalam
 * 1 jam" berbeda antara HTML hasil build dan jam pengunjung → React #418.
 */
const NowContext = createContext<number | null>(null);

export function NowProvider({
  children,
  fallback,
}: {
  children: React.ReactNode;
  /** Jam data untuk render pertama; default = waktu snapshot ter-bundle. */
  fallback?: string;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const fallbackMs = new Date(fallback ?? staticSnapshot().generatedAt).getTime();
  return (
    <NowContext.Provider value={now ?? (Number.isFinite(fallbackMs) ? fallbackMs : 0)}>
      <span hidden data-hydrated={now !== null} />
      {children}
    </NowContext.Provider>
  );
}

/** Timestamp "sekarang" (jam feed sebelum mount, jam dinding sesudahnya). */
export function useNowValue(): number {
  return useContext(NowContext) ?? 0;
}

/** True setelah mount bila perlu membedakan perilaku server/klien. */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}
