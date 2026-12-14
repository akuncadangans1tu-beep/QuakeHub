import { makeDemoFeed } from "./demo";
import { getFeed } from "./feed";
import type { QuakeFeed } from "./types";

/**
 * Feed untuk render server: pakai data live bila tersedia.
 * Bila seluruh sumber gagal (offline / mode demo), kembalikan data contoh
 * supaya halaman tetap bisa dirender tanpa error.
 */
export async function loadFeedSafe(): Promise<{ feed: QuakeFeed; demo: boolean }> {
  try {
    const feed = await getFeed();
    if (feed.degraded || feed.events.length === 0) {
      return { feed: feed.events.length ? feed : makeDemoFeed(), demo: true };
    }
    return { feed, demo: false };
  } catch {
    return { feed: makeDemoFeed(), demo: true };
  }
}
