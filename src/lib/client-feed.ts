import { BASE_PATH, IS_STATIC_BUILD } from "./config";
import { asFeed, makeFeed, type FeedPart } from "./feed";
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
  (u) => `https://corsproxy.io/?url=${encodeURIComponent(u)}`,
  (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
];

const BMKG_FEEDS = [
  "https://data.bmkg.go.id/DataMKG/TEWS/gempaterkini.json",
  "https://data.bmkg.go.id/DataMKG/TEWS/gempadirasakan.json",
];

const EMSC_WINDOW_HOURS = 26;

export const snapshotUrl = () => `${BASE_PATH}/data/feed.json`;
export const legacyFeedUrl = () => `${BASE_PATH}/api/feed`;

async function getJson(
  url: string,
  { timeout = 12_000 }: { timeout?: number } = {},
): Promise<unknown> {
  const res = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** Fetch dengan fallback proxy CORS. */
async function getJsonViaProxy<T>(url: string, parse: (raw: unknown) => T): Promise<T> {
  const attempts: (() => Promise<T>)[] = [
    async () => parse(await getJson(url)),
    ...CORS_PROXIES.map(
      (proxy) => async () => parse(await getJson(proxy(url), { timeout: 15_000 })),
    ),
  ];
  let lastError: unknown;
  for (const attempt of attempts) {
    try {
      return await attempt();
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Proxy CORS tidak tersedia");
}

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

/* ---- BMKG: salinan parser di lib/sources/bmkg.ts (tidak diimpor agar bundle
        halaman tidak menarik kode server) ---- */

function decodeEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .trim();
}

type BmkgRaw = Record<string, string>;

function parseBmkgXml(xml: string): BmkgRaw[] {
  const items: BmkgRaw[] = [];
  const blockRe = /<gempa>([\s\S]*?)<\/gempa>/g;
  let block: RegExpExecArray | null;
  while ((block = blockRe.exec(xml))) {
    const raw: BmkgRaw = {};
    const tagRe = /<([A-Za-z]+)>([\s\S]*?)<\/\1>/g;
    let tag: RegExpExecArray | null;
    while ((tag = tagRe.exec(block[1]))) {
      if (!(tag[1] in raw)) raw[tag[1]] = decodeEntities(tag[2]);
    }
    if (raw.DateTime && raw.Coordinates) items.push(raw);
  }
  return items;
}

function parseBmkgTime(raw?: string): Date | null {
  if (!raw) return null;
  const v = raw.trim().replace(" ", "T");
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(v)) {
    const withZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(v) ? v : `${v}+07:00`;
    const d = new Date(withZone);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const fallback = new Date(raw);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function parseBmkgCoords(s: string): { lat: number; lon: number } | null {
  const m = s.match(/(-?\d+(?:\.\d+)?)\s*(LU|LS|N|S)\s*,\s*(-?\d+(?:\.\d+)?)\s*(BT|BB|E|W)/i);
  if (!m) return null;
  return {
    lat: Number(m[1]) * (/LS|S/i.test(m[2]) ? -1 : 1),
    lon: Number(m[3]) * (/BB|W/i.test(m[4]) ? -1 : 1),
  };
}

function parseBmkg(items: BmkgRaw[]): Quake[] {
  const byId = new Map<string, Quake>();
  for (const raw of items) {
    const coords = parseBmkgCoords(raw.Coordinates ?? "");
    const time = parseBmkgTime(raw.DateTime);
    if (!coords || !time) continue;
    const potency = (raw.Potensi ?? "").toLowerCase();
    const tsunami = potency.includes("tsunami") && !potency.includes("tidak");
    const feltRaw = raw.Dirasakan?.trim();
    const felt =
      feltRaw && !/tidak dirasakan/i.test(feltRaw)
        ? feltRaw.split(",").map((x) => x.trim()).filter((x) => /^[IVX]+/i.test(x)).length ||
          undefined
        : undefined;
    const magnitude = Number(raw.Magnitude?.match(/-?\d+(?:\.\d+)?/)?.[0] ?? 0);
    const depth = Math.max(0, Number(raw.Depth?.match(/-?\d+(?:\.\d+)?/)?.[0] ?? 0));
    const q: Quake = {
      id: `bmkg:${raw.DateTime}:${coords.lat.toFixed(2)}:${coords.lon.toFixed(2)}`,
      source: "BMKG",
      sourceEventId: `${raw.DateTime}-${coords.lat}-${coords.lon}`,
      time: time.toISOString(),
      magnitude,
      magType: "M",
      latitude: coords.lat,
      longitude: coords.lon,
      depth,
      place: (raw.Wilayah ?? "").trim() || "Indonesia",
      region: raw.Wilayah?.trim(),
      country: "Indonesia",
      tsunami,
      felt,
      url: "https://www.bmkg.go.id/gempabumi/gempabumi-terkini.bmkg",
    };
    const prev = byId.get(q.id);
    if (prev) {
      byId.set(q.id, {
        ...prev,
        magnitude: Math.max(prev.magnitude, q.magnitude),
        felt: prev.felt ?? q.felt,
        tsunami: prev.tsunami || q.tsunami,
        place: prev.place.length >= q.place.length ? prev.place : q.place,
        depth: prev.depth || q.depth,
      });
    } else {
      byId.set(q.id, q);
    }
  }
  return [...byId.values()];
}

/** Pecah payload BMKG (XML atau mirror JSON) menjadi baris mentah. */
function bmkgRows(raw: unknown): BmkgRaw[] {
  const text = typeof raw === "string" ? raw.trim() : "";
  if (text.startsWith("{")) {
    const json = JSON.parse(text) as { Infogempa?: { gempa?: BmkgRaw | BmkgRaw[] } };
    const g = json.Infogempa?.gempa;
    return Array.isArray(g) ? g : g ? [g] : [];
  }
  return parseBmkgXml(text);
}

/* ------------------------------- fetchers -------------------------------- */

const USGS_URL =
  "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";

function emscUrl(): string {
  const start = new Date(Date.now() - EMSC_WINDOW_HOURS * 3600_000)
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z");
  return `https://www.seismicportal.eu/fdsnws/event/1/query?format=geojson&limit=800&start=${encodeURIComponent(start)}`;
}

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
        return part("EMSC", () => getJsonViaProxy(emscUrl(), parseEmsc));
      if (source === "BMKG")
        return part("BMKG", async () => {
          const payloads = await Promise.all(
            BMKG_FEEDS.map((url) => getJsonViaProxy(url, (raw) => raw)),
          );
          return parseBmkg(payloads.flatMap(bmkgRows));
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
