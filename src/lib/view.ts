import { haversineKm } from "./geo";
import type { Quake, QuakeFeed } from "./types";

/**
 * Data turunan untuk halaman detail gempa.
 * Angka "dekat episentrum" dihitung dari feed yang sama (jendela ±14 hari,
 * radius 300 km) — tidak ada request tambahan.
 */
export function toView(
  quake: Quake,
  feed: QuakeFeed,
  demo: boolean,
): { nearby: Quake[]; demo: boolean } {
  const nearby = feed.events
    .filter(
      (e) =>
        e.id !== quake.id &&
        Math.abs(+new Date(e.time) - +new Date(quake.time)) < 14 * 864e5 &&
        haversineKm(quake.latitude, quake.longitude, e.latitude, e.longitude) <= 300,
    )
    .sort((a, b) => +new Date(b.time) - +new Date(a.time))
    .slice(0, 5);

  return { nearby, demo };
}
