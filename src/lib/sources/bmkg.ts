import type { Quake } from "../types";

/**
 * BMKG (Indonesia) — data terbuka gempa bumi.
 *
 *  1. autogempa.json       → gempa terbaru (satu event, paling segar)
 *  2. gempaterkini.json    → daftar gempa terkini (M ≥ 5.0)
 *  3. gempadirasakan.json  → gempa yang dirasakan (skala MMI)
 *
 * Endpoint berakhiran `.json` tetapi isinya bergantung pada waktu/dokumen:
 *  - XML  `<Infogempa><gempa><DateTime>…`   (paling umum)
 *  - JSON `{"Infogempa":{"gempa":{…}}}` dengan field:
 *      DateTime   : "2026-12-12T11:20:37+00:00"
 *      Coordinates: "3.00,126.81"          (lat,lon)
 *      Lintang    : "3.00 LU"  / Bujur: "126.81 BT"
 *      Magnitude  : "5.4"      Kedalaman: "10 km"
 *    (perhatikan: BUKAN `Depth`, dan koordinat BUKAN "3.00 LS, 126.81 BT")
 *
 * Parser di bawah menangani kedua bentuk tersebut.
 */
const BASE = "https://data.bmkg.go.id/DataMKG/TEWS";
const FEEDS = ["autogempa.json", "gempaterkini.json", "gempadirasakan.json"] as const;

type BmkgRaw = Record<string, string>;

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

function parseXmlEvents(xml: string): BmkgRaw[] {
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
    if (raw.DateTime || raw.Coordinates || raw.Lintang) items.push(raw);
  }
  return items;
}

function firstNumber(s?: string): number | null {
  if (!s) return null;
  const m = s.match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}

function hemisphereSign(s: string | undefined, negative: "S" | "W"): number {
  return s && new RegExp(`\\b${negative}\\b`, "i").test(s) ? -1 : 1;
}

/** Koordinat dari `Coordinates` ("3.00,126.81") atau pasangan Lintang/Bujur. */
function parseCoordinates(raw: BmkgRaw): { lat: number; lon: number } | null {
  const lintang = raw.Lintang;
  const bujur = raw.Bujur;
  const lintangNum = firstNumber(lintang);
  const bujurNum = firstNumber(bujur);
  if (lintangNum !== null && bujurNum !== null) {
    return {
      lat: lintangNum * hemisphereSign(lintang, "S"),
      lon: bujurNum * hemisphereSign(bujur, "W"),
    };
  }

  const text = raw.Coordinates?.trim();
  if (!text) return null;

  // "3.00 LS, 101.05 BT" (format tampilan BMKG)
  const withDir = text.match(
    /(-?\d+(?:\.\d+)?)\s*(LU|LS|N|S)\s*,\s*(-?\d+(?:\.\d+)?)\s*(BT|BB|E|W)/i,
  );
  if (withDir) {
    return {
      lat: Number(withDir[1]) * (/LS|S/i.test(withDir[2]) ? -1 : 1),
      lon: Number(withDir[3]) * (/BB|W/i.test(withDir[4]) ? -1 : 1),
    };
  }

  // "3.00,126.81" (format API, lat,lon bertanda)
  const plain = text.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (plain) {
    return { lat: Number(plain[1]), lon: Number(plain[2]) };
  }
  return null;
}

/**
 * BMKG memakai DateTime ISO dengan offset, tetapi sebagian mirror memakai
 * "YYYY-MM-DD HH:mm:ss" tanpa zona. Tanggal di situs BMKG selalu WIB (UTC+7).
 */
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

function toQuake(raw: BmkgRaw): Quake | null {
  const coords = parseCoordinates(raw);
  const time = parseBmkgTime(raw.DateTime);
  if (!coords || !time) return null;

  const potency = (raw.Potensi ?? "").toLowerCase();
  const tsunami = potency.includes("tsunami") && !potency.includes("tidak");

  const feltRaw = raw.Dirasakan?.trim();
  const felt =
    feltRaw && !/tidak dirasakan/i.test(feltRaw)
      ? feltRaw.split(",").map((x) => x.trim()).filter((x) => /^[IVX]+/i.test(x)).length ||
        undefined
      : undefined;

  const depth =
    firstNumber(raw.Depth) ?? firstNumber(raw.Kedalaman) ?? 0;

  return {
    id: `bmkg:${raw.DateTime}:${coords.lat.toFixed(2)}:${coords.lon.toFixed(2)}`,
    source: "BMKG",
    sourceEventId: `${raw.DateTime}-${coords.lat}-${coords.lon}`,
    time: time.toISOString(),
    magnitude: firstNumber(raw.Magnitude) ?? 0,
    magType: "M",
    latitude: coords.lat,
    longitude: coords.lon,
    depth: Math.max(0, depth),
    place: (raw.Wilayah ?? "").trim() || "Indonesia",
    region: raw.Wilayah?.trim(),
    country: "Indonesia",
    tsunami,
    felt,
    url: "https://www.bmkg.go.id/gempabumi/gempabumi-terkini.bmkg",
  };
}

/** Gempa yang sama bisa muncul di kedua feed (dan sebagai XML + JSON). */
function dedupe(quakes: Quake[]): Quake[] {
  const byKey = new Map<string, Quake>();
  for (const q of quakes) {
    const key = `${q.time.slice(0, 16)}|${q.latitude.toFixed(2)}|${q.longitude.toFixed(2)}`;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, q);
      continue;
    }
    byKey.set(key, {
      ...prev,
      magnitude: Math.max(prev.magnitude, q.magnitude),
      felt: prev.felt ?? q.felt,
      tsunami: prev.tsunami || q.tsunami,
      place: prev.place.length >= q.place.length ? prev.place : q.place,
      depth: prev.depth || q.depth,
    });
  }
  return [...byKey.values()].sort((a, b) => +new Date(b.time) - +new Date(a.time));
}

/** Pecah payload BMKG (XML atau JSON) menjadi baris mentah. */
export function bmkgRows(payload: string): BmkgRaw[] {
  const text = payload.trim();
  if (!text) return [];

  if (text.startsWith("{")) {
    const json = JSON.parse(text) as { Infogempa?: { gempa?: BmkgRaw | BmkgRaw[] } };
    const g = json.Infogempa?.gempa;
    return Array.isArray(g) ? g : g ? [g] : [];
  }
  if (text.startsWith("<")) return parseXmlEvents(text);
  return [];
}

/** Parse payload BMKG (XML/JSON) menjadi daftar gempa yang sudah di-dedupe. */
export function parseBmkgPayload(payload: string): Quake[] {
  return dedupe(
    bmkgRows(payload)
      .map(toQuake)
      .filter((q): q is Quake => q !== null),
  );
}

async function fetchFeed(file: string): Promise<string> {
  const res = await fetch(`${BASE}/${file}`, {
    cache: "no-store",
    headers: { "user-agent": "QuakeHub/1.0 (monitoring)" },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`BMKG ${file} HTTP ${res.status}`);
  return res.text();
}

export async function fetchBMKG(): Promise<Quake[]> {
  const results = await Promise.allSettled(FEEDS.map((f) => fetchFeed(f)));
  const ok = results.filter(
    (r): r is PromiseFulfilledResult<string> => r.status === "fulfilled",
  );
  if (ok.length === 0) {
    const first = results[0] as PromiseRejectedResult;
    throw new Error(String(first.reason?.message ?? "BMKG tidak dapat dihubungi"));
  }
  // Baris bisa duplikat antar-feed, jadi parse semuanya lalu dedupe sekali.
  return dedupe(
    ok
      .flatMap((r) => bmkgRows(r.value))
      .map(toQuake)
      .filter((q): q is Quake => q !== null),
  );
}
