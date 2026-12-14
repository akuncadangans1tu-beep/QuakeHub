/**
 * Model data gempa yang dipakai di seluruh aplikasi.
 *
 * Setiap sumber (USGS, EMSC, BMKG) punya format mentah yang berbeda,
 * lalu dinormalisasi ke bentuk `Quake` di lib/sources/*.
 */

export type SourceId = "EMSC" | "BMKG" | "USGS" | "GFZ" | "GA" | "JMA";

export interface SourceMeta {
  id: SourceId;
  name: string;
  fullName: string;
  country: string;
  accent: string;
  description: string;
  website: string;
}

/** Laporan alternatif dari sumber lain untuk gempa yang sama. */
export interface QuakeVariant {
  source: SourceId;
  magnitude: number;
  depth: number;
  time: string;
  place?: string;
}

export interface Quake {
  /** ID unik global, mis. "usgs:us7000abcd" */
  id: string;
  source: SourceId;
  /** ID asli dari sumber */
  sourceEventId: string;
  /** Waktu kejadian (ISO 8601, UTC) */
  time: string;
  /** Waktu update di sumber, jika ada */
  updated?: string;
  magnitude: number;
  /** Jenis magnitudo, mis. "Mww", "mb", "M" */
  magType?: string;
  latitude: number;
  longitude: number;
  /** Kedalaman dalam km (>= 0) */
  depth: number;
  /** Teks lokasi dari sumber */
  place: string;
  region?: string;
  country?: string;
  tsunami: boolean;
  felt?: number;
  alert?: "green" | "yellow" | "orange" | "red" | null;
  significance?: number;
  url?: string;
  /** Laporan lain untuk gempa yang sama (hasil dedupe lintas sumber). */
  variants?: QuakeVariant[];
}

export interface QuakeHourBucket {
  hour: string;
  count: number;
  maxMag: number;
}

export interface QuakeDayBucket {
  day: string;
  count: number;
  maxMag: number;
}

export interface FeedMeta {
  source: SourceId;
  ok: boolean;
  count: number;
  fetchedAt: string;
  error?: string;
  ms?: number;
}

export interface QuakeFeed {
  events: Quake[];
  meta: FeedMeta[];
  generatedAt: string;
  /** true bila seluruh sumber gagal */
  degraded: boolean;
  /**
   * Asal data:
   * - live      : hasil pengambilan langsung
   * - snapshot  : cadangan statis (dibuat saat build/deploy)
   * - demo      : data contoh karena semua sumber tak terjangkau
   */
  mode?: "live" | "snapshot" | "demo";
  /** Waktu snapshot dibuat (bila mode = snapshot) */
  snapshotAt?: string;
  stats: {
    total: number;
    merged: number;
    sources: Partial<Record<SourceId, number>>;
    strongest: Quake | null;
    latest: Quake | null;
    biggest24h: Quake | null;
  };
}

export type TimeRange = "1h" | "6h" | "24h" | "all";

export type SortKey = "time" | "magnitude" | "depth" | "distance";

export type DepthFilter = "all" | "shallow" | "intermediate" | "deep";

export interface QuakeFilters {
  sources: SourceId[];
  minMag: number;
  depth: DepthFilter;
  range: TimeRange;
  search: string;
  tsunamiOnly: boolean;
  sort: SortKey;
}

export const SOURCES: Record<SourceId, SourceMeta> = {
  EMSC: {
    id: "EMSC",
    name: "EMSC",
    fullName: "European-Mediterranean Seismological Centre",
    country: "Eropa",
    accent: "#f59e0b",
    description:
      "Jaringan seismik Eropa yang juga mengumpulkan gempa global dengan notifikasi cepat.",
    website: "https://www.emsc-csem.org/",
  },
  BMKG: {
    id: "BMKG",
    name: "BMKG",
    fullName: "Badan Meteorologi, Klimatologi, dan Geofisika",
    country: "Indonesia",
    accent: "#f43f5e",
    description:
      "Sumber resmi gempa di Indonesia: gempa terkini, gempa dirasakan, dan potensi tsunami.",
    website: "https://www.bmkg.go.id/gempabumi",
  },
  USGS: {
    id: "USGS",
    name: "USGS",
    fullName: "United States Geological Survey",
    country: "Amerika Serikat",
    accent: "#38bdf8",
    description:
      "Katalog gempa global dengan magnitudo, mekanisme fokus, dan shake map.",
    website: "https://earthquake.usgs.gov/earthquakes/map/",
  },
  GFZ: {
    id: "GFZ",
    name: "GFZ",
    fullName: "GFZ German Research Centre for Geosciences",
    country: "Jerman",
    accent: "#a78bfa",
    description: "Katalog gempa global dari pusat riset geosains Jerman (GEOFON).",
    website: "https://geofon.gfz-potsdam.de/",
  },
  GA: {
    id: "GA",
    name: "Geoscience AU",
    fullName: "Geoscience Australia",
    country: "Australia",
    accent: "#fb923c",
    description: "Laporan gempa dari lembaga geosains Australia.",
    website: "https://earthquakes.ga.gov.au/",
  },
  JMA: {
    id: "JMA",
    name: "JMA",
    fullName: "Japan Meteorological Agency",
    country: "Jepang",
    accent: "#e879f9",
    description: "Informasi gempa dari Badan Meteorologi Jepang.",
    website: "https://www.jma.go.jp/bosai/map.html",
  },
};

/** Sumber yang aktif diambil datanya oleh server. */
export const ACTIVE_SOURCES: SourceId[] = ["EMSC", "BMKG", "USGS"];

export const ALL_SOURCE_IDS = Object.keys(SOURCES) as SourceId[];

export const RANGE_META: Record<TimeRange, { label: string; short: string; hours: number }> = {
  "1h": { label: "1 jam terakhir", short: "1 jam", hours: 1 },
  "6h": { label: "6 jam terakhir", short: "6 jam", hours: 6 },
  "24h": { label: "24 jam terakhir", short: "24 jam", hours: 24 },
  // Sumber publikasi hanya menyimpan sekitar 1–2 hari terakhir.
  all: { label: "seluruh feed terkini", short: "semua", hours: Number.POSITIVE_INFINITY },
};

export const DEPTH_OPTIONS: { value: DepthFilter; label: string; hint: string }[] = [
  { value: "all", label: "Semua", hint: "Semua kedalaman" },
  { value: "shallow", label: "Dangkal", hint: "< 70 km" },
  { value: "intermediate", label: "Menengah", hint: "70–300 km" },
  { value: "deep", label: "Dalam", hint: "> 300 km" },
];

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "time", label: "Terbaru" },
  { value: "magnitude", label: "Terkuat" },
  { value: "depth", label: "Paling dalam" },
  { value: "distance", label: "Terdekat" },
];

export const DEFAULT_FILTERS: QuakeFilters = {
  sources: [...ACTIVE_SOURCES],
  minMag: 0,
  depth: "all",
  range: "24h",
  search: "",
  tsunamiOnly: false,
  sort: "time",
};
