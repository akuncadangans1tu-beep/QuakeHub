import type { Quake } from "./types";

/* -------------------------------------------------------------------------- */
/*  Jarak & arah                                                               */
/* -------------------------------------------------------------------------- */

const EARTH_RADIUS_KM = 6371;

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

const COMPASS = [
  "Utara",
  "Timur Laut",
  "Timur",
  "Tenggara",
  "Selatan",
  "Barat Daya",
  "Barat",
  "Barat Laut",
];

export function bearingToCompass(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): string {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  const brng = (toDeg(Math.atan2(y, x)) + 360) % 360;
  return COMPASS[Math.round(brng / 45) % 8];
}

export function placeFromPoint(lat: number, lon: number): string {
  const ns = lat >= 0 ? "LU" : "LS";
  const ew = lon >= 0 ? "BT" : "BB";
  return `${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lon).toFixed(2)}° ${ew}`;
}

/** Jarak dari titik epicenter ke sebuah koordinat acuan, mis. kota. */
export function distanceLabel(
  lat: number,
  lon: number,
  ref: { lat: number; lon: number; name: string },
): string {
  const km = haversineKm(lat, lon, ref.lat, ref.lon);
  const dir = bearingToCompass(ref.lat, ref.lon, lat, lon);
  return `${Math.round(km)} km ${dir} dari ${ref.name}`;
}

/* -------------------------------------------------------------------------- */
/*  Klasifikasi kedalaman                                                      */
/* -------------------------------------------------------------------------- */

export type DepthClass = {
  label: string;
  short: string;
  color: string;
  description: string;
};

export function depthClass(depth: number): DepthClass {
  if (depth < 70)
    return {
      label: "Dangkal",
      short: "Dangkal",
      color: "#34d399",
      description: "Kedalaman < 70 km, guncangan biasanya lebih terasa kuat di permukaan.",
    };
  if (depth < 300)
    return {
      label: "Menengah",
      short: "Menengah",
      color: "#38bdf8",
      description: "Kedalaman 70–300 km, terasa hingga radius yang cukup luas.",
    };
  return {
    label: "Dalam",
    short: "Dalam",
    color: "#a78bfa",
    description: "Kedalaman > 300 km, getaran umumnya terasa lebih lembut namun luas.",
  };
}

/* -------------------------------------------------------------------------- */
/*  Skala magnitudo                                                            */
/* -------------------------------------------------------------------------- */

export type MagClass = {
  min: number;
  label: string;
  meaning: string;
  color: string;
  glow: string;
};

const MAG_CLASSES: MagClass[] = [
  {
    min: 7,
    label: "Mayor",
    meaning: "Berpotensi merusak luas, dapat memicu tsunami.",
    color: "#ef4444",
    glow: "rgba(239,68,68,.45)",
  },
  {
    min: 6,
    label: "Kuat",
    meaning: "Berpotensi menimbulkan kerusakan di dekat episentrum.",
    color: "#f97316",
    glow: "rgba(249,115,22,.4)",
  },
  {
    min: 5,
    label: "Sedang",
    meaning: "Dirasakan luas, kerusakan ringan mungkin terjadi.",
    color: "#facc15",
    glow: "rgba(250,204,21,.35)",
  },
  {
    min: 4,
    label: "Ringan",
    meaning: "Dirasakan banyak orang, tanpa kerusakan berarti.",
    color: "#84cc16",
    glow: "rgba(132,204,22,.3)",
  },
  {
    min: 3,
    label: "Kecil",
    meaning: "Dirasakan sebagian kecil orang di sekitar episentrum.",
    color: "#22d3ee",
    glow: "rgba(34,211,238,.28)",
  },
  {
    min: 0,
    label: "Mikro",
    meaning: "Umumnya hanya terekam oleh sensor seismik.",
    color: "#64748b",
    glow: "rgba(100,116,139,.25)",
  },
];

export function magClass(magnitude: number): MagClass {
  return MAG_CLASSES.find((c) => magnitude >= c.min) ?? MAG_CLASSES[MAG_CLASSES.length - 1];
}

export function magColor(magnitude: number): string {
  return magClass(magnitude).color;
}

export function magRadius(magnitude: number): number {
  const r = 14 + (Math.max(magnitude, 0) ** 1.55) * 1.9;
  return Math.min(Math.round(r), 56);
}

export function magnitudeLabel(magnitude: number): string {
  return `M ${magnitude.toFixed(1)}`;
}

/* -------------------------------------------------------------------------- */
/*  Heuristik tsunami & signifikansi                                            */
/* -------------------------------------------------------------------------- */

export function isTsunamiPotential(q: Pick<Quake, "magnitude" | "depth">): boolean {
  return q.magnitude >= 6.5 && q.depth <= 70;
}

export function tsunamiLabel(q: Quake): string {
  if (q.tsunami) return "Peringatan tsunami aktif di sumber";
  if (isTsunamiPotential(q)) return "Berpotensi tsunami (M ≥ 6.5, kedalaman dangkal)";
  return "Tidak berpotensi tsunami berdasarkan kriteria dasar";
}

/* -------------------------------------------------------------------------- */
/*  Zona waktu                                                                 */
/* -------------------------------------------------------------------------- */

export const JAKARTA_TZ = "Asia/Jakarta";

export function relativeTime(iso: string, now = Date.now()): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const sec = Math.round(diff / 1000);
  if (sec < 10) return "baru saja";
  if (sec < 60) return `${sec} detik lalu`;
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} menit lalu`;
  const hour = Math.round(min / 60);
  if (hour < 24) return `${hour} jam lalu`;
  const day = Math.round(hour / 24);
  if (day < 30) return `${day} hari lalu`;
  const month = Math.round(day / 30);
  return `${month} bulan lalu`;
}

export function formatJakarta(iso: string, withZone = true): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: JAKARTA_TZ,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    ...(withZone ? { timeZoneName: "short" } : {}),
  }).format(new Date(iso));
}

export function formatUTC(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso));
}

export function formatLocal(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(iso));
}

export function formatTimeShort(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: JAKARTA_TZ,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(iso));
}

export function formatDay(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: JAKARTA_TZ,
    weekday: "short",
    day: "2-digit",
    month: "short",
  }).format(new Date(iso));
}

/* -------------------------------------------------------------------------- */
/*  Format angka                                                               */
/* -------------------------------------------------------------------------- */

export function formatCoord(lat: number, lon: number): string {
  return `${Math.abs(lat).toFixed(3)}° ${lat >= 0 ? "LU" : "LS"}, ${Math.abs(lon).toFixed(3)}° ${lon >= 0 ? "BT" : "BB"}`;
}

export function formatNumber(n: number, digits = 0): string {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(n);
}

export function formatDepth(depth: number): string {
  return `${formatNumber(depth, 1)} km`;
}
