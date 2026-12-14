import { eventSlug } from "./slug";

/**
 * Mode build.
 *
 * - "server" (default): Next.js penuh dengan API routes. Data diambil di server,
 *   jadi BMKG/EMSC/USGS semuanya bisa dipakai (tidak terhalang CORS browser).
 * - "static": untuk GitHub Pages / hosting statis. Tidak ada server, sehingga
 *   data diambil langsung oleh browser dan hanya sumber yang mengizinkan CORS
 *   (USGS) yang pasti bekerja; BMKG/EMSC dicoba lewat proxy publik.
 *
 * Nilai ini di-inline saat build (variabel NEXT_PUBLIC_*), jadi aman dipakai
 * di kode klien maupun server.
 */
export const BUILD_MODE: "server" | "static" =
  process.env.NEXT_PUBLIC_QUAKEHUB_STATIC === "1" ? "static" : "server";

export const IS_STATIC_BUILD = BUILD_MODE === "static";

/** Base path (mis. "/QuakeHub" saat dipasang di GitHub Pages project site). */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** URL publik, untuk metadata Open Graph. */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://quakehub.vercel.app";

/** Berapa lama data dianggap cukup segar sebelum diambil ulang. */
export const REFRESH_MS = {
  server: 60_000,
  static: 120_000,
} as const;

/**
 * URL internal yang sadar base path (aman untuk GitHub Pages project site).
 * `next/link` sudah menambahkan basePath sendiri, jadi BASE_PATH hanya
 * disisipkan saat kode berjalan di Node (build/prerender) — bukan di browser.
 */
export function href(path: string): string {
  return path.startsWith("/") ? path : `/${path}`;
}

/** Tautan halaman detail gempa (trailing slash agar cocok dengan `output: export`). */
export function quakeHref(id: string): string {
  // Sengaja tanpa BASE_PATH: next/link menambahkannya sendiri, dan tautan
  // absolut yang di-hardcode akan tampil dobel di HTML hasil prerender.
  // Slug (bukan id mentah) agar nama folder pada export statis aman.
  return `/gempa/${eventSlug(id)}/`;
}
