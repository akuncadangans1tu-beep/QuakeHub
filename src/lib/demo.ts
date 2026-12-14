import { mergeQuakes } from "./merge";
import type { Quake, QuakeFeed, SourceId } from "./types";

/**
 * Data contoh untuk "mode demo".
 *
 * Dipakai HANYA ketika seluruh sumber tidak dapat dihubungi (offline, blokir
 * jaringan, dsb.) sehingga UI tetap bisa dijelajahi. Semua angka di bawah
 * adalah contoh yang menyerupai laporan nyata, bukan data seismik resmi.
 */

type Row = [
  source: SourceId,
  mag: number,
  lat: number,
  lon: number,
  depth: number,
  place: string,
  minutesAgo: number,
  extra?: Partial<Quake>,
];

const ROWS: Row[] = [
  ["BMKG", 4.6, -6.12, 104.92, 18, "64 km Barat Daya Pesisir Barat, Lampung", 22, { felt: 3 }],
  ["EMSC", 4.6, -6.05, 104.99, 21, "Southern Sumatra, Indonesia", 23],
  ["BMKG", 5.1, -8.84, 118.42, 62, "87 km Tenggara Bima, NTB", 74, { felt: 2 }],
  ["USGS", 5.0, -8.79, 118.51, 58, "101 km SE of Bima, Indonesia", 76],
  ["BMKG", 3.4, -2.71, 104.33, 10, "38 km Barat Daya Palembang, Sumsel", 41, { felt: 2 }],
  ["BMKG", 5.4, 1.21, 97.42, 24, "63 km Barat Daya Nias Barat, Sumut", 138],
  ["EMSC", 5.2, 1.28, 97.31, 30, "Nias Region, Indonesia", 140],
  ["USGS", 5.3, 1.19, 97.48, 27, "78 km SW of Teluk Dalam, Indonesia", 139],
  ["BMKG", 4.1, -3.92, 102.61, 33, "22 km Barat Daya Argamakmur, Bengkulu", 176, { felt: 2 }],
  ["BMKG", 4.2, -3.9, 102.55, 30, "32 km Barat Daya Kota Bengkulu", 240],
  ["USGS", 6.1, 38.22, 142.19, 35, "74 km ESE of Ishinomaki, Japan", 95],
  ["EMSC", 6.0, 38.18, 142.31, 40, "Off East Coast of Honshu, Japan", 96],
  ["USGS", 4.8, 35.61, -117.42, 8, "12 km NE of Ridgecrest, CA", 61],
  ["EMSC", 2.9, 38.05, 22.11, 12, "Greece", 188],
  ["USGS", 6.4, -29.71, -176.32, 22, "Kermadec Islands Region", 320],
  ["EMSC", 5.1, -30.02, -176.11, 35, "Kermadec Islands, New Zealand", 322],
  ["BMKG", 4.9, -1.88, 120.31, 41, "58 km Tenggara Palu, Sulteng", 265, { felt: 2 }],
  ["BMKG", 5.6, -6.42, 130.21, 112, "98 km Barat Laut Tanimbar, Maluku", 410],
  ["USGS", 5.5, -6.51, 130.08, 119, "Banda Sea", 412],
  ["USGS", 5.9, 51.21, -178.62, 44, "Andreanof Islands, Aleutian Is.", 520],
  ["EMSC", 3.8, 40.71, 29.12, 10, "Western Turkey", 352],
  ["USGS", 4.2, 40.66, 29.19, 12, "9 km S of Yalova, Turkey", 355],
  ["BMKG", 3.2, -7.61, 108.22, 14, "27 km Tenggara Cianjur, Jabar", 305, { felt: 2 }],
  ["BMKG", 4.0, -7.55, 108.31, 11, "19 km Timur Laut Cianjur, Jabar", 590],
  ["USGS", 5.2, -17.81, -178.41, 560, "Fiji Islands Region", 640],
  ["EMSC", 5.3, -17.92, -178.28, 572, "Fiji Region", 644],
  ["USGS", 4.6, 19.42, -155.28, 31, "8 km SSE of Volcano, Hawaii", 430],
  ["BMKG", 5.7, 0.91, 125.61, 64, "92 km Tenggara Bitung, Sulut", 700],
  ["EMSC", 5.5, 0.96, 125.54, 60, "Minahasa Peninsula, Indonesia", 703],
  ["USGS", 5.6, 0.88, 125.68, 67, "110 km SE of Bitung, Indonesia", 701],
  ["BMKG", 5.0, -9.71, 118.92, 21, "64 km Barat Daya Sumba Barat, NTT", 820],
  ["USGS", 4.4, 28.12, 57.21, 10, "Southern Iran", 510],
  ["EMSC", 4.1, 28.19, 57.33, 12, "Southern Iran", 514],
  ["USGS", 5.8, -20.21, -173.91, 10, "Tonga Region", 960],
  ["EMSC", 6.2, 44.41, 148.21, 35, "Kuril Islands", 1120],
  ["USGS", 6.3, 44.36, 148.32, 30, "138 km E of Kuril'sk, Russia", 1122],
  ["BMKG", 4.3, -8.31, 111.21, 56, "92 km Selatan Trenggalek, Jatim", 1250],
  ["BMKG", 4.8, 2.91, 95.61, 36, "118 km Barat Daya Simeulue, Aceh", 1440],
  ["EMSC", 4.9, -15.42, -173.12, 10, "Samoa Islands Region", 1500],
  ["USGS", 4.9, 13.31, 144.91, 78, "Guam Region", 1680],
  ["BMKG", 5.3, -4.21, 134.61, 10, "88 km Barat Daya Kaimana, Papua Barat", 1810],
  ["USGS", 5.1, -4.28, 134.52, 15, "Near the South Coast of Papua, Indonesia", 1812],
  ["BMKG", 4.5, -2.11, 100.31, 47, "92 km Barat Daya Mukomuko, Bengkulu", 1900],
  ["USGS", 5.7, 17.21, -61.31, 24, "Antigua and Barbuda Region", 2050],
  ["EMSC", 5.6, 17.18, -61.42, 30, "Leeward Islands", 2053],
  ["BMKG", 3.9, -8.72, 116.21, 18, "13 km Tenggara Lombok Tengah, NTB", 2200, { felt: 3 }],
  ["USGS", 4.1, -8.79, 116.31, 22, "17 km SE of Praya, Indonesia", 2202],
  ["BMKG", 5.9, -6.91, 129.61, 201, "89 km Barat Laut Banda, Maluku", 2600],
  ["EMSC", 5.7, -6.98, 129.72, 190, "Banda Sea", 2604],
  ["USGS", 5.4, 61.21, -149.91, 42, "28 km N of Anchorage, Alaska", 2900],
  ["USGS", 4.0, 34.21, 25.31, 15, "Crete, Greece", 3200],
  ["EMSC", 4.3, 34.18, 25.41, 12, "Crete, Greece", 3205],
  ["BMKG", 5.2, -7.81, 119.31, 288, "54 km Barat Laut Labuan Bajo, NTT", 3500],
  ["USGS", 5.2, 32.21, 104.31, 18, "Sichuan, China", 3700],
  ["EMSC", 5.0, -22.31, 172.61, 60, "Southeast of the Loyalty Islands", 4100],
  ["BMKG", 4.7, 4.21, 126.61, 78, "88 km Tenggara Tahuna, Sulut", 4400],
];

const SOURCE_URL: Record<SourceId, string> = {
  EMSC: "https://www.seismicportal.eu/",
  BMKG: "https://www.bmkg.go.id/gempabumi",
  USGS: "https://earthquake.usgs.gov/earthquakes/map/",
  GFZ: "https://geofon.gfz-potsdam.de/",
  GA: "https://earthquakes.ga.gov.au/",
  JMA: "https://www.jma.go.jp/bosai/map.html",
};

export function makeDemoEvents(now = Date.now()): Quake[] {
  return ROWS.map(([source, magnitude, latitude, longitude, depth, place, minutesAgo, extra], i) => {
    const time = new Date(now - minutesAgo * 60_000).toISOString();
    return {
      id: `demo:${source.toLowerCase()}:${i}`,
      source,
      sourceEventId: `demo-${i}`,
      time,
      magnitude,
      magType: source === "BMKG" ? "M" : "mww",
      latitude,
      longitude,
      depth,
      place,
      tsunami: false,
      url: SOURCE_URL[source],
      variants: [{ source, magnitude, depth, time, place }],
      ...extra,
    } satisfies Quake;
  });
}

export function makeDemoFeed(now = Date.now()): QuakeFeed {
  // Lewatkan jalur merge yang sama seperti data live supaya laporan ganda
  // (mis. BMKG + EMSC untuk gempa yang sama) tampil sebagai satu kejadian.
  const events = mergeQuakes(makeDemoEvents(now));
  const maxBy = (fn: (q: Quake) => number) =>
    events.reduce<Quake | null>((best, q) => (!best || fn(q) > fn(best) ? q : best), null);
  const latest = events[0] ?? null;

  return {
    events,
    meta: [],
    generatedAt: new Date(now).toISOString(),
    degraded: true,
    stats: {
      total: events.length,
      merged: 0,
      sources: {
        EMSC: events.filter((e) => e.source === "EMSC").length,
        BMKG: events.filter((e) => e.source === "BMKG").length,
        USGS: events.filter((e) => e.source === "USGS").length,
      },
      strongest: maxBy((q) => q.magnitude),
      latest,
      biggest24h: maxBy((q) => q.magnitude),
    },
  };
}
