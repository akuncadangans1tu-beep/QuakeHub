import { countMerged, mergeQuakes } from "./merge";
import { fetchBMKG } from "./sources/bmkg";
import { fetchEMSC } from "./sources/emsc";
import { fetchUSGS } from "./sources/usgs";
import {
  ACTIVE_SOURCES,
  type FeedMeta,
  type Quake,
  type QuakeFeed,
  type SourceId,
} from "./types";

/**
 * Ambil semua sumber secara paralel, gabungkan, dan dedupe.
 * Dipakai oleh /api/feed dan halaman detail, dengan cache in-memory singkat
 * supaya API publik tidak dibombardir.
 */

const FETCHERS: Partial<Record<SourceId, () => Promise<Quake[]>>> = {
  USGS: fetchUSGS,
  EMSC: fetchEMSC,
  BMKG: fetchBMKG,
};

export interface FeedPart {
  source: SourceId;
  ok: boolean;
  events: Quake[];
  meta: FeedMeta;
}

/**
 * Ambil semua sumber paralel dan kembalikan per-sumber (belum di-merge).
 * Dipakai buildFeed() di server, builder statis, dan fetch di browser.
 */
export async function fetchFeedParts(): Promise<FeedPart[]> {
  return Promise.all(
    ACTIVE_SOURCES.map(async (source) => {
      const started = Date.now();
      const fetcher = FETCHERS[source];
      if (!fetcher) {
        return {
          source,
          ok: false,
          events: [] as Quake[],
          meta: {
            source,
            ok: false,
            count: 0,
            fetchedAt: new Date().toISOString(),
            error: "Sumber belum tersedia",
          } satisfies FeedMeta,
        };
      }
      try {
        const events = await fetcher();
        return {
          source,
          ok: true,
          events,
          meta: {
            source,
            ok: true,
            count: events.length,
            fetchedAt: new Date().toISOString(),
            ms: Date.now() - started,
          } satisfies FeedMeta,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return {
          source,
          ok: false,
          events: [] as Quake[],
          meta: {
            source,
            ok: false,
            count: 0,
            fetchedAt: new Date().toISOString(),
            error: message,
            ms: Date.now() - started,
          } satisfies FeedMeta,
        };
      }
    }),
  );
}

/** Gabungkan hasil per-sumber menjadi QuakeFeed siap pakai (dedupe + statistik). */
export function asFeed(results: FeedPart[]): QuakeFeed {
  const events = mergeQuakes(results.flatMap((r) => r.events));
  const sources: Partial<Record<SourceId, number>> = {};
  for (const r of results) sources[r.source] = r.events.length;
  return makeFeed(events, results.map((r) => r.meta), { sources });
}

/** Susun QuakeFeed dari daftar event (dipakai juga untuk snapshot & data contoh). */
export function makeFeed(
  events: Quake[],
  meta: FeedMeta[],
  options?: {
    mode?: QuakeFeed["mode"];
    snapshotAt?: string;
    generatedAt?: string;
    sources?: Partial<Record<SourceId, number>>;
  },
): QuakeFeed {
  const maxBy = (list: Quake[], fn: (q: Quake) => number) =>
    list.reduce<Quake | null>((best, q) => (!best || fn(q) > fn(best) ? q : best), null);

  const latest = events.reduce<Quake | null>(
    (best, q) => (!best || +new Date(q.time) > +new Date(best.time) ? q : best),
    null,
  );

  const sources: Partial<Record<SourceId, number>> = { ...(options?.sources ?? {}) };
  if (!options?.sources) {
    for (const q of events) sources[q.source] = (sources[q.source] ?? 0) + 1;
  }

  const okSources = meta.filter((m) => m.ok).length;

  return {
    events,
    meta,
    generatedAt: options?.generatedAt ?? new Date().toISOString(),
    degraded: meta.length > 0 && okSources === 0,
    mode: options?.mode,
    snapshotAt: options?.snapshotAt,
    stats: {
      total: events.length,
      merged: countMerged(events),
      sources,
      strongest: maxBy(events, (q) => q.magnitude),
      latest,
      biggest24h: maxBy(
        events.filter((q) => Date.now() - +new Date(q.time) <= 24 * 3600 * 1000),
        (q) => q.magnitude,
      ),
    },
  };
}

export async function buildFeed(): Promise<QuakeFeed> {
  return asFeed(await fetchFeedParts());
}

const TTL_MS = 45_000;

const cache = globalThis as unknown as {
  __quakehubFeedCache?: { at: number; data: QuakeFeed };
  __quakehubFeedInflight?: Promise<QuakeFeed>;
};

/** buildFeed dengan cache in-memory + dedupe request bersamaan. */
export async function getFeed(options?: { force?: boolean }): Promise<QuakeFeed> {
  const now = Date.now();
  if (!options?.force && cache.__quakehubFeedCache && now - cache.__quakehubFeedCache.at < TTL_MS) {
    return cache.__quakehubFeedCache.data;
  }

  cache.__quakehubFeedInflight ??= buildFeed()
    .then((data) => {
      cache.__quakehubFeedCache = { at: Date.now(), data };
      return data;
    })
    .finally(() => {
      cache.__quakehubFeedInflight = undefined;
    });

  return cache.__quakehubFeedInflight;
}
