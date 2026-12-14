import { BASE_PATH, IS_STATIC_BUILD } from "./config";
import { asFeed, makeFeed, type FeedPart } from "./feed";
import { parseBmkgPayload } from "./sources/bmkg";
import {
  emscQueryUrl as serverEmscQueryUrl,
  parseEmscText,
} from "./sources/emsc";
import {
  ACTIVE_SOURCES,
  type Quake,
  type QuakeFeed,
  type SourceId,
} from "./types";

/* -------------------------------------------------------------------------- */
/*  Static (GitHub Pages) build                                                */
/*                                                                             */
/*  Tidak ada server, jadi data diambil langsung oleh browser. Urutannya:      */
/*   1. snapshot JSON yang dipublikasikan saat build (selalu ada)              */
/*   2. fetch langsung ke sumber yang mengizinkan CORS (USGS)                  */
/*   3. BMKG/EMSC lewat proxy CORS publik, dicoba berurutan                    */
/*  Sumber yang berhasil digabung; bila semuanya gagal, snapshot tetap dipakai.*/
/* -------------------------------------------------------------------------- */

/**
 * Proxy yang mencerminkan respons apa adanya ke header CORS terbuka.
 * Dicoba satu per satu; boleh kosong / tidak berfungsi tanpa merusak UI.
 */
const CORS_PROXIES: ((url: string) => string)[] = [
  (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
  (u) => `https://corsproxy.io/?url=${encodeURIComponent(u)}`,
  (u) => `https://cors.isomorphic-git.org/${u}`,
];

const BMKG_FEEDS = [
  "https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json",
  "https://data.bmkg.go.id/DataMKG/TEWS/gempaterkini.json",
  "https://data.bmkg.go.id/DataMKG/TEWS/gempadirasakan.json",
];

const EMSC_WINDOW_HOURS = 26;

export const snapshotUrl = () => `${BASE_PATH}/data/feed.json`;
export const legacyFeedUrl = () => `${BASE_PATH}/api/feed`;

async function getText(
  url: string,
  { timeout = 12_000 }: { timeout?: number } = {},
): Promise<string> {
  const res = await fetch(url, {
    headers: { accept: "application/json, text/csv, */*" },
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function getJson(url: string, opts?: { timeout?: number }): Promise<unknown> {
  return JSON.parse(await getText(url, opts)) as unknown;
}

/** Fetch dengan fallback berantai: langsung → beberapa proxy CORS. */
async function withProxyFallback<T>(
  url: string,
  read: (target: string) => Promise<T>,
): Promise<T> {
  const attempts: (() => Promise<T>)[] = [
    () => read(url),
    ...CORS_PROXIES.map((proxy) => () => read(proxy(url))),
  ];
  let lastError: unknown;
  for (const attempt of attempts) {
    try {
      return await attempt();
    } catch (err) {
      lastError = err;
    }
  }
  const reason = lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(`tidak dapat diakses (${reason})`);
}

const getTextViaProxy = (url: string) =>
  withProxyFallback(url, (target) => getText(target, { timeout: 15_000 }));

const getJsonViaProxy = (url: string) =>
  withProxyFallback(url, async (target) => JSON.parse(await getText(target, { timeout: 15_000 })) as unknown);

/* ------------------------------- parsers --------------------------------- */

type UsgsFeature = {
  id: string;
  properties: {
    mag: number | null;
    place: string | null;
    time: number;
    updated: number;
    tsunami: number;
    magType: string | null;
    url: string | null;
    alert: string | null;
    sig: number | null;
    felt: number | null;
  };
  geometry: { coordinates: [number, number, number] };
};

function parseUsgs(raw: unknown): Quake[] {
  const json = raw as { features?: UsgsFeature[] };
  if (!Array.isArray(json?.features)) throw new Error("USGS: format tak dikenal");
  return json.features
    .filter((f) => f.geometry?.coordinates?.length >= 3 && Number.isFinite(f.properties?.time))
    .map((f) => {
      const [lon, lat, depth] = f.geometry.coordinates;
      const p = f.properties;
      return {
        id: `usgs:${f.id}`,
        source: "USGS" as const,
        sourceEventId: f.id,
        time: new Date(p.time).toISOString(),
        updated: p.updated ? new Date(p.updated).toISOString() : undefined,
        magnitude: p.mag ?? 0,
        magType: p.magType ?? undefined,
        latitude: lat,
        longitude: lon,
        depth: Math.max(0, depth ?? 0),
        place: p.place || "Lokasi tidak diketahui",
        tsunami: p.tsunami === 1,
        alert: (p.alert as Quake["alert"]) ?? null,
        significance: p.sig ?? undefined,
        felt: p.felt ?? undefined,
        url: p.url ?? undefined,
      } satisfies Quake;
    });
}

type EmscFeature = {
  id: string;
  geometry: { coordinates: [number, number, number] };
  properties: {
    mag: number | null;
    magtype: string | null;
    time: string;
    lastupdate: string | null;
    flynn_region: string | null;
    unid: string;
  };
};

function parseEmsc(raw: unknown): Quake[] {
  const json = raw as { features?: EmscFeature[] };
  if (!Array.isArray(json?.features)) throw new Error("EMSC: format tak dikenal");
  return json.features
    .filter((f) => f.geometry?.coordinates?.length >= 3)
    .map((f) => {
      const [lon, lat, depth] = f.geometry.coordinates;
      const p = f.properties;
      return {
        id: `emsc:${f.id || p.unid}`,
        source: "EMSC" as const,
        sourceEventId: f.id || p.unid,
        time: new Date(p.time).toISOString(),
        updated: p.lastupdate ? new Date(p.lastupdate).toISOString() : undefined,
        magnitude: p.mag ?? 0,
        magType: p.magtype ?? undefined,
        latitude: lat,
        longitude: lon,
        depth: Math.max(0, depth ?? 0),
        place: p.flynn_region || "Lokasi tidak diketahui",
        tsunami: false,
        url: `https://www.seismicportal.eu/eventdetails.html?unid=${p.unid}`,
      } satisfies Quake;
    });
}

/* ------------------------------- fetchers -------------------------------- */

const USGS_URL =
  "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";

const emscStart = () =>
  new Date(Date.now() - EMSC_WINDOW_HOURS * 3600_000)
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z");

async function part(
  source: SourceId,
  run: () => Promise<Quake[]>,
): Promise<FeedPart> {
  const started = Date.now();
  try {
    const events = await run();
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
      },
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    return {
      source,
      ok: false,
      events: [],
      meta: {
        source,
        ok: false,
        count: 0,
        fetchedAt: new Date().toISOString(),
        error: reason === "Failed to fetch" ? "diblokir CORS / jaringan" : reason,
        ms: Date.now() - started,
      },
    };
  }
}

/** Ambil semua sumber yang bisa diakses browser. Tiap sumber independen. */
export async function fetchStaticFeedParts(): Promise<FeedPart[]> {
  return Promise.all(
    ACTIVE_SOURCES.map((source) => {
      if (source === "USGS") return part("USGS", async () => parseUsgs(await getJson(USGS_URL)));
      if (source === "EMSC")
        return part("EMSC", async () => {
          // Format teks dipilih karena paling ringan & paling ramah proxy.
          try {
            const events = parseEmscText(await getTextViaProxy(serverEmscQueryUrl("text", emscStart())));
            if (events.length) return events;
          } catch {
            /* lanjut ke GeoJSON di bawah */
          }
          const geo = parseEmsc(await getJsonViaProxy(serverEmscQueryUrl("geojson", emscStart())));
          if (!geo.length) throw new Error("EMSC: tidak ada data");
          return geo;
        });
      if (source === "BMKG")
        return part("BMKG", async () => {
          // allSettled: satu feed gagal tidak membatalkan feed lain.
          const payloads = await Promise.allSettled(
            BMKG_FEEDS.map((url) => getTextViaProxy(url)),
          );
          const events = payloads.flatMap((r) =>
            r.status === "fulfilled" ? parseBmkgPayload(r.value) : [],
          );
          if (!events.length) {
            const reason = payloads.find((r) => r.status === "rejected");
            throw new Error(
              reason?.status === "rejected"
                ? reason.reason instanceof Error
                  ? reason.reason.message
                  : String(reason.reason)
                : "format BMKG tidak dikenali",
            );
          }
          return events;
        });
      return part(source, async () => []);
    }),
  );
}

/* ------------------------------- snapshot -------------------------------- */

let snapshotCache: { at: number; feed: QuakeFeed } | null = null;

export async function loadSnapshot(): Promise<QuakeFeed | null> {
  if (snapshotCache && Date.now() - snapshotCache.at < 10 * 60_000) {
    return snapshotCache.feed;
  }
  try {
    const raw = (await getJson(snapshotUrl(), { timeout: 8_000 })) as QuakeFeed;
    if (!raw?.events?.length) return null;
    const feed: QuakeFeed = { ...raw, mode: "snapshot" };
    snapshotCache = { at: Date.now(), feed };
    return feed;
  } catch {
    return null;
  }
}

/** Snapshot + data live (bila ada) digabung; event lama tetap bisa dibuka. */
function mergeWithSnapshot(snapshot: QuakeFeed | null, live: QuakeFeed): QuakeFeed {
  if (!snapshot?.events.length) return live;
  const liveIds = new Set(live.events.map((e) => e.id));
  const extra = snapshot.events.filter((e) => !liveIds.has(e.id));
  if (!extra.length) return live;
  const events = [...live.events, ...extra].sort(
    (a, b) => +new Date(b.time) - +new Date(a.time),
  );
  return makeFeed(events, live.meta, {
    mode: live.mode,
    snapshotAt: snapshot.generatedAt,
  });
}

/* ------------------------------ entry point ------------------------------ */

export async function loadClientFeed(): Promise<QuakeFeed> {
  if (!IS_STATIC_BUILD) {
    // Mode server: API route yang sudah menangani cache & dedupe.
    return (await getJson(legacyFeedUrl(), { timeout: 20_000 })) as QuakeFeed;
  }

  const snapshot = await loadSnapshot();
  const parts = await fetchStaticFeedParts();
  const okParts = parts.filter((p) => p.ok && p.events.length > 0);

  if (okParts.length === 0) {
    if (snapshot) return snapshot;
    throw new Error("Semua sumber tidak dapat dihubungi dari browser.");
  }

  const live = asFeed(parts);
  return mergeWithSnapshot(snapshot, { ...live, mode: "live" });
}
