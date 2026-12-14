import { haversineKm } from "./geo";
import {
  ACTIVE_SOURCES,
  DEFAULT_FILTERS,
  DEPTH_OPTIONS,
  RANGE_META,
  SORT_OPTIONS,
  type Quake,
  type QuakeFeed,
  type QuakeFilters,
  type SourceId,
} from "./types";

/** Bersihkan filter dari localStorage agar nilai lama/tak dikenal tidak merusak UI. */
export function sanitizeFilters(input: Partial<QuakeFilters> | undefined): QuakeFilters {
  const merged = { ...DEFAULT_FILTERS, ...(input ?? {}) };
  const f: QuakeFilters = { ...merged };

  if (!(f.range in RANGE_META)) f.range = DEFAULT_FILTERS.range;
  if (!SORT_OPTIONS.some((s) => s.value === f.sort)) f.sort = DEFAULT_FILTERS.sort;
  if (!DEPTH_OPTIONS.some((d) => d.value === f.depth)) f.depth = DEFAULT_FILTERS.depth;

  const sources = Array.isArray(f.sources) ? f.sources : [];
  f.sources = sources.filter((s) => ACTIVE_SOURCES.includes(s));
  if (f.sources.length === 0) f.sources = [...ACTIVE_SOURCES];

  f.minMag = Number.isFinite(f.minMag) ? Math.min(9, Math.max(0, f.minMag)) : 0;
  f.search = typeof f.search === "string" ? f.search : "";
  f.tsunamiOnly = Boolean(f.tsunamiOnly);

  return f;
}

/** Titik acuan default — Palembang, lokasi pengguna. */
export const HOME = { lat: -2.9761, lon: 104.7754, name: "Palembang" };

export function isDefaultFilters(f: QuakeFilters): boolean {
  return (
    f.minMag === DEFAULT_FILTERS.minMag &&
    f.depth === DEFAULT_FILTERS.depth &&
    f.range === DEFAULT_FILTERS.range &&
    f.search.trim() === "" &&
    !f.tsunamiOnly &&
    f.sort === DEFAULT_FILTERS.sort &&
    f.sources.length === DEFAULT_FILTERS.sources.length &&
    DEFAULT_FILTERS.sources.every((s) => f.sources.includes(s))
  );
}

export function filterQuakes(
  feed: QuakeFeed | undefined,
  filters: QuakeFilters,
  ref = HOME,
  now = Date.now(),
): Quake[] {
  if (!feed?.events?.length) return [];
  const hours = RANGE_META[filters.range].hours;
  const cutoff = Number.isFinite(hours) ? now - hours * 3600 * 1000 : Number.NEGATIVE_INFINITY;
  const q = filters.search.trim().toLowerCase();
  const sourceSet = new Set<SourceId>(filters.sources);

  const filtered = feed.events.filter((e) => {
    if (!sourceSet.has(e.source)) return false;
    if (e.magnitude < filters.minMag) return false;
    if (+new Date(e.time) < cutoff) return false;
    if (filters.tsunamiOnly && !e.tsunami) return false;
    if (filters.depth === "shallow" && e.depth >= 70) return false;
    if (filters.depth === "intermediate" && (e.depth < 70 || e.depth > 300)) return false;
    if (filters.depth === "deep" && e.depth < 300) return false;
    if (q) {
      const hay = `${e.place} ${e.region ?? ""} ${e.country ?? ""} ${e.source}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const withDist = filtered.map((event) => ({
    event,
    dist: haversineKm(ref.lat, ref.lon, event.latitude, event.longitude),
  }));

  withDist.sort((a, b) => {
    switch (filters.sort) {
      case "magnitude":
        return (
          b.event.magnitude - a.event.magnitude ||
          +new Date(b.event.time) - +new Date(a.event.time)
        );
      case "depth":
        return b.event.depth - a.event.depth;
      case "distance":
        return a.dist - b.dist;
      case "time":
      default:
        return +new Date(b.event.time) - +new Date(a.event.time);
    }
  });

  return withDist.map((x) => x.event);
}

export interface Summary {
  total: number;
  last24h: number;
  mag5: number;
  tsunami: number;
  deepest: Quake | null;
  strongest: Quake | null;
  newest: Quake | null;
  avgDepth: number;
}

export function summarize(events: Quake[], now = Date.now()): Summary {
  const last24h = events.filter((e) => now - +new Date(e.time) <= 24 * 3600 * 1000).length;
  const mag5 = events.filter((e) => e.magnitude >= 5).length;
  const tsunami = events.filter((e) => e.tsunami).length;
  const strongest = events.reduce<Quake | null>(
    (b, e) => (!b || e.magnitude > b.magnitude ? e : b),
    null,
  );
  const deepest = events.reduce<Quake | null>(
    (b, e) => (!b || e.depth > b.depth ? e : b),
    null,
  );
  const newest = events.reduce<Quake | null>(
    (b, e) => (!b || +new Date(e.time) > +new Date(b.time) ? e : b),
    null,
  );
  const avgDepth =
    events.length > 0 ? events.reduce((s, e) => s + e.depth, 0) / events.length : 0;

  return { total: events.length, last24h, mag5, tsunami, deepest, strongest, newest, avgDepth };
}

export interface ActivityBucket {
  key: string;
  label: string;
  count: number;
  maxMag: number;
}

/** Agregasi jumlah gempa per jam area waktu Jakarta — untuk sparkline 24 jam. */
export function hourlyActivity(events: Quake[], now = Date.now()): ActivityBucket[] {
  const buckets: ActivityBucket[] = [];
  const step = 3600 * 1000;
  const start = Math.floor(now / step) * step - 23 * step;
  const fmt = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
  });
  for (let i = 0; i < 24; i++) {
    const t = start + i * step;
    buckets.push({ key: new Date(t).toISOString(), label: fmt.format(new Date(t)), count: 0, maxMag: 0 });
  }
  const first = start;
  for (const e of events) {
    const t = +new Date(e.time);
    if (t < first || t > now) continue;
    const idx = Math.min(23, Math.floor((t - first) / step));
    buckets[idx].count += 1;
    buckets[idx].maxMag = Math.max(buckets[idx].maxMag, e.magnitude);
  }
  return buckets;
}

const MAG_BINS = [
  { label: "<2", min: -1, max: 2, color: "#475569" },
  { label: "2–3", min: 2, max: 3, color: "#22d3ee" },
  { label: "3–4", min: 3, max: 4, color: "#38bdf8" },
  { label: "4–5", min: 4, max: 5, color: "#84cc16" },
  { label: "5–6", min: 5, max: 6, color: "#facc15" },
  { label: "6–7", min: 6, max: 7, color: "#f97316" },
  { label: "7+", min: 7, max: 99, color: "#ef4444" },
];

export function magnitudeHistogram(events: Quake[]) {
  return MAG_BINS.map((b) => ({
    label: b.label,
    color: b.color,
    count: events.filter((e) => e.magnitude >= b.min && e.magnitude < b.max).length,
  }));
}

export function topQuakes(events: Quake[], n = 5): Quake[] {
  return [...events].sort((a, b) => b.magnitude - a.magnitude || +new Date(b.time) - +new Date(a.time)).slice(0, n);
}
