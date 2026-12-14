"use client";

import { createContext, useContext } from "react";
import { useNow } from "@/lib/hooks";

const NowContext = createContext<number>(Date.now());

/** Satu sumber "sekarang" untuk seluruh pohon komponen, supaya label relatif konsisten. */
export function NowProvider({ children }: { children: React.ReactNode }) {
  const now = useNow(15_000);
  return <NowContext.Provider value={now}>{children}</NowContext.Provider>;
}

export function useNowValue(): number {
  return useContext(NowContext);
}
