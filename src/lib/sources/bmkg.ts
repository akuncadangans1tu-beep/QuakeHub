import type { Quake } from "../types";

/**
 * BMKG (Indonesia) — data terbuka gempa bumi.
 *
 *  1. gempaterkini.json    → gempa terakhir M ≥ 5.0
 *  2. gempadirasakan.json  → gempa yang dirasakan (skala MMI)
 *
 * Dokumen sumber berupa XML dengan root <Infogempa><gempa>… meski
 * disajikan memakai ekstensi .json. Kita parse manual tanpa dependency,
 * sekaligus menoleransi mirror yang benar-benar menyajikan JSON.
 */
const BASE = "https://data.bmkg.go.id/DataMKG/TEWS";
const FEEDS = ["gempaterkini.json", "gempadirasakan.json"] as const;

type BmkgRaw = {
  Tanggal: string;
  Jam: string;
  DateTime: string;
  Coordinates: string;
  Magnitude: string;
  Depth: string;
  Wilayah: string;
  Dirasakan?: string;
  Potensi?: string;
  Shakemap?: string;
};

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

/**
 * BMKG memakai DateTime ISO dengan offset ("2024-01-09T13:12:23+07:00"),
 * tetapi sebagian mirror memakai format "YYYY-MM-DD HH:mm:ss" tanpa zona.
 * Tanggal di situs BMKG selalu WIB (UTC+7).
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

function parseXmlEvents(xml: string): BmkgRaw[] {
  const items: BmkgRaw[] = [];
  const blockRe = /<gempa>([\s\S]*?)<\/gempa>/g;
  let block: RegExpExecArray | null;
  while ((block = blockRe.exec(xml))) {
    const raw: Record<string, string> = {};
    const tagRe = /<([A-Za-z]+)>([\s\S]*?)<\/\1>/g;
    let tag: RegExpExecArray | null;
    while ((tag = tagRe.exec(block[1]))) {
      if (!(tag[1] in raw)) raw[tag[1]] = decodeEntities(tag[2]);
    }
    if (raw.DateTime && raw.Coordinates) items.push(raw as unknown as BmkgRaw);
  }
  return items;
}

function parseMagnitude(s?: string): number {
  if (!s) return 0;
  const m = s.match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : 0;
}

function parseDepthKm(s?: string): number {
  if (!s) return 0;
  // Contoh: "10 km", "12 km", "3.4 km"
  const m = s.match(/-?\d+(?:\.\d+)?/);
  return m ? Math.max(0, Number(m[0])) : 0;
}

function parseCoordinates(s: string): { lat: number; lon: number } | null {
  // "3.15 LS, 101.05 BT" atau "6.2 LU, 95.1 BT"
  const m = s.match(
    /(-?\d+(?:\.\d+)?)\s*(LU|LS|N|S)\s*,\s*(-?\d+(?:\.\d+)?)\s*(BT|BB|E|W)/i,
  );
  if (!m) return null;
  const lat = Number(m[1]) * (/LS|S/i.test(m[2]) ? -1 : 1);
  const lon = Number(m[3]) * (/BB|W/i.test(m[4]) ? -1 : 1);
  return { lat, lon };
}

function toQuakes(items: BmkgRaw[], kind: "terkini" | "dirasakan"): Quake[] {
  return items.flatMap((raw) => {
    const coords = parseCoordinates(raw.Coordinates ?? "");
    const time = parseBmkgTime(raw.DateTime);
    if (!coords || !time) return [];
    const potency = (raw.Potensi ?? "").toLowerCase();
    const tsunami = potency.includes("tsunami") && !potency.includes("tidak");
    const feltRaw = raw.Dirasakan?.trim();
    const feltCount =
      feltRaw && !/tidak dirasakan/i.test(feltRaw)
        ? feltRaw
            .split(",")
            .map((s) => s.trim())
            .filter((s) => /^[IVX]+/i.test(s)).length || undefined
        : undefined;
    return [
      {
        id: `bmkg:${raw.DateTime}:${coords.lat.toFixed(2)}:${coords.lon.toFixed(2)}`,
        source: "BMKG" as const,
        sourceEventId: `${raw.DateTime}-${coords.lat}-${coords.lon}`,
        time: time.toISOString(),
        magnitude: parseMagnitude(raw.Magnitude),
        magType: "M",
        latitude: coords.lat,
        longitude: coords.lon,
        depth: parseDepthKm(raw.Depth),
        place: (raw.Wilayah ?? "").trim() || "Indonesia",
        region: raw.Wilayah?.trim(),
        country: "Indonesia",
        tsunami,
        felt: feltCount || undefined,
        url: "https://www.bmkg.go.id/gempabumi/gempabumi-terkini.bmkg",
      },
    ];
  });
}

async function fetchFeed(file: string): Promise<BmkgRaw[]> {
  const res = await fetch(`${BASE}/${file}`, {
    cache: "no-store",
    headers: { "user-agent": "QuakeHub/1.0 (monitoring)" },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`BMKG ${file} HTTP ${res.status}`);
  const text = (await res.text()).trim();
  if (text.startsWith("{")) {
    const json = JSON.parse(text) as {
      Infogempa?: { gempa?: BmkgRaw | BmkgRaw[] };
    };
    const g = json.Infogempa?.gempa;
    return Array.isArray(g) ? g : g ? [g] : [];
  }
  return parseXmlEvents(text);
}

export async function fetchBMKG(): Promise<Quake[]> {
  const results = await Promise.allSettled(FEEDS.map((f) => fetchFeed(f)));
  const fulfilled = results.filter(
    (r): r is PromiseFulfilledResult<BmkgRaw[]> => r.status === "fulfilled",
  );
  if (fulfilled.length === 0) {
    const first = results[0] as PromiseRejectedResult;
    throw new Error(String(first.reason?.message ?? "BMKG tidak dapat dihubungi"));
  }
  const terkini = results[0].status === "fulfilled" ? results[0].value : [];
  const dirasakan = results[1].status === "fulfilled" ? results[1].value : [];

  // Gempa yang sama bisa muncul di kedua feed. Merged by waktu + koordinat,
  // pertahankan catatan yang lebih kaya (mis. info "dirasakan").
  const byKey = new Map<string, Quake>();
  for (const q of [...toQuakes(terkini, "terkini"), ...toQuakes(dirasakan, "dirasakan")]) {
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
