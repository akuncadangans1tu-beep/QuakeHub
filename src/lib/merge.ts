import { haversineKm } from "./geo";
import type { Quake, QuakeVariant, SourceId } from "./types";

/**
 * Dedupe lintas sumber.
 *
 * Satu gempa sering dilaporkan oleh USGS, EMSC, dan BMKG sekaligus dengan
 * magnitudo/kedalaman yang sedikit berbeda. Strategi:
 *  - anggap duplikat bila selisih waktu ≤ 90 detik dan jarak episentrum ≤ 120 km
 *  - pilih laporan "utama" dari sumber prioritas (BMKG untuk wilayah Indonesia,
 *    lalu USGS, baru EMSC)
 *  - simpan laporan tiap sumber di `variants` agar bisa dibandingkan
 */
const PRIORITY: Record<SourceId, number> = {
  BMKG: 0,
  USGS: 1,
  EMSC: 2,
  GFZ: 3,
  GA: 4,
  JMA: 5,
};

export const MERGE_WINDOW_SECONDS = 90;
export const MERGE_DISTANCE_KM = 120;
const BUCKET_MS = MERGE_WINDOW_SECONDS * 1000;

function isSameEvent(a: Quake, b: Quake): boolean {
  const dt = Math.abs(+new Date(a.time) - +new Date(b.time)) / 1000;
  if (dt > MERGE_WINDOW_SECONDS) return false;
  return haversineKm(a.latitude, a.longitude, b.latitude, b.longitude) <= MERGE_DISTANCE_KM;
}

function toVariant(q: Quake): QuakeVariant {
  return {
    source: q.source,
    magnitude: q.magnitude,
    depth: q.depth,
    time: q.time,
    place: q.place,
  };
}

export function mergeQuakes(events: Quake[]): Quake[] {
  const sorted = [...events].sort((a, b) => {
    const p = PRIORITY[a.source] - PRIORITY[b.source];
    if (p !== 0) return p;
    return +new Date(b.time) - +new Date(a.time);
  });

  const merged: Quake[] = [];
  const buckets = new Map<number, Quake[]>();
  const seen = new Set<string>();

  for (const q of sorted) {
    if (seen.has(q.id)) continue;
    seen.add(q.id);

    const key = Math.floor(+new Date(q.time) / BUCKET_MS);
    const candidates = [
      ...(buckets.get(key - 1) ?? []),
      ...(buckets.get(key) ?? []),
      ...(buckets.get(key + 1) ?? []),
    ];
    const match = candidates.find((m) => isSameEvent(m, q));

    if (!match) {
      const item: Quake = { ...q, variants: [toVariant(q)] };
      merged.push(item);
      const list = buckets.get(key) ?? [];
      list.push(item);
      buckets.set(key, list);
      continue;
    }

    // Detail dari BMKG selalu menang untuk lokasi, tsunami, dan wilayah Indonesia.
    if (q.source === "BMKG") {
      match.place = q.place;
      match.region = q.region ?? match.region;
      match.country = q.country ?? match.country;
      match.tsunami = q.tsunami || match.tsunami;
      match.felt = q.felt ?? match.felt;
      match.url = q.url ?? match.url;
    } else {
      // Magnitudo yang dilaporkan lebih tinggi dipakai sebagai nilai utama.
      if (q.magnitude > match.magnitude) {
        match.magnitude = q.magnitude;
        match.magType = q.magType ?? match.magType;
        match.url = q.url ?? match.url;
      }
      match.alert = match.alert ?? q.alert ?? null;
      match.significance = Math.max(match.significance ?? 0, q.significance ?? 0) || undefined;
    }

    match.tsunami = match.tsunami || q.tsunami;

    if (!match.variants?.some((v) => v.source === q.source)) {
      match.variants = [...(match.variants ?? []), toVariant(q)];
    }
  }

  return merged
    .map((q) => ({
      ...q,
      variants: (q.variants ?? []).sort((a, b) => PRIORITY[a.source] - PRIORITY[b.source]),
    }))
    .sort((a, b) => +new Date(b.time) - +new Date(a.time));
}

export function countMerged(events: Quake[]): number {
  return events.reduce((acc, q) => acc + Math.max(0, (q.variants?.length ?? 1) - 1), 0);
}
