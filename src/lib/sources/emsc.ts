import type { Quake } from "../types";

/**
 * EMSC / seismicportal.eu — FDSN event service.
 * Format GeoJSON dengan properties yang sedikit berbeda dari USGS.
 */
const FEED =
  "https://www.seismicportal.eu/fdsnws/event/1/query?format=geojson&limit=800&start=";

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

export async function fetchEMSC(): Promise<Quake[]> {
  const res = await fetch(`${FEED}${isoWindow()}`, {
    cache: "no-store",
    headers: { "user-agent": "QuakeHub/1.0 (monitoring)" },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`EMSC HTTP ${res.status}`);
  const json = (await res.json()) as { features: EmscFeature[] };
  if (!Array.isArray(json.features)) throw new Error("EMSC: format tak dikenal");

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
