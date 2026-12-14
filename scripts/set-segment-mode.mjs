#!/usr/bin/env node
/**
 * Mengatur `export const dynamic` pada halaman detail gempa.
 *
 * Next.js hanya menerima string literal, jadi nilai ini tidak bisa bercabang
 * lewat env di dalam file route. Build statis menyetelnya ke "force-static"
 * dan mengembalikannya ke "force-dynamic" setelah selesai.
 *
 *   node scripts/set-segment-mode.mjs static
 *   node scripts/set-segment-mode.mjs dynamic
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const file = resolve(root, "src/app/gempa/[id]/page.tsx");

export const SEGMENT_RE = /export const dynamic = "force-(?:dynamic|static)";/;

export async function readRouteFile() {
  return readFile(file, "utf8");
}

export async function writeSegmentMode(mode) {
  const src = await readRouteFile();
  if (!SEGMENT_RE.test(src)) throw new Error("Baris `export const dynamic` tidak ditemukan");
  await writeFile(file, src.replace(SEGMENT_RE, `export const dynamic = "${mode}";`));
}

if (process.argv[1] && process.argv[1].endsWith("set-segment-mode.mjs")) {
  const mode = process.argv[2] === "static" ? "force-static" : "force-dynamic";
  await writeSegmentMode(mode);
  console.log(`✔ halaman /gempa/[id] → ${mode}`);
}
