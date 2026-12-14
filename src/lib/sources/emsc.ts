import type { Quake } from "../types";

/**
 * EMSC / seismicportal.eu — FDSN event service.
 * Format GeoJSON dengan properties yang sedikit berbeda dari USGS.
 */
const FEED = "https://www.seismicportal.eu/fdsnws/event/1/query";

const BASE_QUERY = `limit=800&start=`;

type EmscFeature = {
  id: string;
  properties: {
    mag: number | null;
    magtype: string | null;
    time: string;
    lastupdate: string | null;
    flynn_region: string | null;
    region: string | null;
    depth: number | null;
    auth: string | null;
    unid: string;
  };
  geometry: { coordinates: [number, number, number] };
};

/** Minta 26 jam terakhir (sama seperti jendela feed USGS 24 jam). */
function isoWindow(): string {
  return new Date(Date.now() - 26 * 3600 * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
}

/** URL kueri FDSN; `format` bisa "geojson" atau "text". */
export function emscQueryUrl(format: "geojson" | "text", start = isoWindow()): string {
  return `${FEED}?format=${format}&${BASE_QUERY}${encodeURIComponent(start)}`;
}

async function getText(url: string): Promise<string> {
  const res = await fetch(url, {
    cache: "no-store",
    headers: { "user-agent": "QuakeHub/1.0 (monitoring)" },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`EMSC HTTP ${res.status}`);
  return res.text();
}

/**
 * Parser CSV/FDSN dari seismicportal (format=text):
 *   #EventID|Time|Latitude|Longitude|Depth/km|…|Magnitude(index 10)|…|EventLocationName(12)
 * Dipakai juga oleh klien browser (client-feed.ts).
 */
export function parseEmscText(text: string): Quake[] {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));

  return lines.flatMap((line) => {
    const c = line.split("|");
    if (c.length < 11) return [];
    const [eventId, time, lat, lon, depth] = c;
    const t = new Date(time);
    const latitude = Number(lat);
    const longitude = Number(lon);
    if (Number.isNaN(t.getTime()) || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return [];
    }
    return [
      {
        id: `emsc:${eventId}`,
        source: "EMSC" as const,
        sourceEventId: eventId,
        time: t.toISOString(),
        magnitude: Number(c[10]) || 0,
        magType: c[9] || undefined,
        latitude,
        longitude,
        depth: Math.max(0, Number(depth) || 0),
        place: (c[12] || "").replace(/^"(.*)"$/, "$1") || "Lokasi tidak diketahui",
        tsunami: false,
        url: `https://www.seismicportal.eu/eventdetails.html?unid=${eventId}`,
      } satisfies Quake,
    ];
  });
}

/** Ambil EMSC: coba GeoJSON, lalu jatuh ke format teks (lebih ringan/kompatibel). */
export async function fetchEMSC(): Promise<Quake[]> {
  try {
    return parseEmscGeoJson(JSON.parse(await getText(emscQueryUrl("geojson"))));
  } catch (geoErr) {
    try {
      const events = parseEmscText(await getText(emscQueryUrl("text")));
      if (events.length) return events;
      throw new Error("EMSC: tidak ada data");
    } catch {
      throw geoErr instanceof Error ? geoErr : new Error(String(geoErr));
    }
  }
}

function parseEmscGeoJson(raw: unknown): Quake[] {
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
        depth: Math.max(0, p.depth ?? depth ?? 0),
        place: p.flynn_region || p.region || "Lokasi tidak diketahui",
        tsunami: false,
        url: `https://www.seismicportal.eu/eventdetails.html?unid=${p.unid}`,
      } satisfies Quake;
    });
}

