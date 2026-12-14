import snapshot from "@/data/snapshot.json";
import { BASE_PATH, IS_STATIC_BUILD } from "./config";
import { makeDemoFeed } from "./demo";
import { getFeed } from "./feed";
import type { QuakeFeed } from "./types";

/**
 * Snapshot statis yang ikut di-commit (dipublikasikan ke /data/feed.json).
 * Dipakai sebagai cadangan saat render di build statis maupun saat sumber
 * tidak dapat dihubungi.
 */
export function staticSnapshot(): QuakeFeed {
  return { ...(snapshot as unknown as QuakeFeed), mode: "snapshot" };
}

/**
 * Feed untuk render server.
 *
 * - Mode server : coba sumber live, fallback ke snapshot/demo.
 * - Mode static : tidak ada server saat build; langsung pakai snapshot supaya
 *   HTML yang dihasilkan identik dengan render klien (menghindari hydration
 *   mismatch). Data live diambil klien setelah mount.
 */
export async function loadFeedSafe(): Promise<{ feed: QuakeFeed; demo: boolean }> {
  const snap = staticSnapshot();

  if (IS_STATIC_BUILD) {
    return { feed: snap, demo: false };
  }

  try {
    const feed = await getFeed();
    if (feed.events.length > 0) return { feed, demo: false };
    return { feed: snap.events.length ? snap : makeDemoFeed(), demo: !snap.events.length };
  } catch {
    return { feed: snap, demo: snap.events.length === 0 };
  }
}

/** URL absolut halaman gempa (dipakai untuk tautan & metadata). */
export function quakeHref(id: string): string {
  return `${BASE_PATH}/gempa/${encodeURIComponent(id)}/`;
}

export { BASE_PATH };
