import type { Quake } from "../types";

const FEED =
  "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";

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

export async function fetchUSGS(): Promise<Quake[]> {
  const res = await fetch(FEED, {
    cache: "no-store",
    headers: { "user-agent": "QuakeHub/1.0 (monitoring)" },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`USGS HTTP ${res.status}`);
  const json = (await res.json()) as { features: UsgsFeature[] };
  if (!Array.isArray(json.features)) throw new Error("USGS: format tak dikenal");

  return json.features
    .filter((f) => f.geometry?.coordinates?.length >= 3)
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
