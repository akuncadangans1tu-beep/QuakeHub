#!/usr/bin/env node
/**
 * Membuat snapshot data gempa untuk build statis (GitHub Pages).
 *
 * Mengambil USGS, EMSC, dan BMKG dari sisi Node (bebas CORS), menggabungkan
 * dengan dedupe yang sama seperti aplikasi, lalu menulis:
 *   public/data/feed.json  → dipublikasikan sebagai /data/feed.json
 *
 * Snapshot ini dipakai sebagai:
 *   1. payload cadangan agar halaman detail tetap bisa dirender saat build
 *   2. data awal sebelum browser berhasil mengambil data live
 *
 * Pemakaian:
 *   node scripts/build-static-data.mjs            # coba live, fallback demo
 *   node scripts/build-static-data.mjs --demo     # paksa data contoh
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outFile = resolve(root, "public/data/feed.json");
const seedFile = resolve(root, "src/data/snapshot.json");
const forceDemo = process.argv.includes("--demo");

async function loadTsModule(relative) {
  const { build } = await import("esbuild");
  const outfile = resolve(root, ".cache/static-data", relative.replaceAll("/", "_") + ".mjs");
  await build({
    entryPoints: [resolve(root, relative)],
    bundle: true,
    platform: "node",
    format: "esm",
    outfile,
    logLevel: "error",
  });
  return import(`${outfile}?v=${Date.now()}`);
}

/**
 * `output: export` tidak mendukung route dinamis. Endpoint ini hanya berguna
 * di mode server, jadi dipindahkan sementara selama build statis.
 */
async function withoutApiRoute(run) {
  const { rename, mkdir, rm } = await import("node:fs/promises");
  const dir = resolve(root, "src/app/api/events");
  const parked = resolve(root, ".parked-api-events");
  await mkdir(resolve(root, ".cache"), { recursive: true });
  await rm(parked, { recursive: true, force: true });
  const moved = await rename(dir, parked).then(() => true, () => false);
  try {
    await run();
  } finally {
    if (moved) {
      await rm(dir, { recursive: true, force: true });
      await rename(parked, dir).catch(() => {});
    }
  }
}

async function main() {
  await withoutApiRoute(async () => {
    await buildSnapshot();
  });
}

async function buildSnapshot() {
  const { fetchFeedParts } = await loadTsModule("src/lib/feed.ts");
  const { makeDemoFeed } = await loadTsModule("src/lib/demo.ts");

  let feed;
  if (forceDemo) {
    feed = makeDemoFeed();
    console.log("⚑ Snapshot demo diminta (--demo).");
  } else {
    try {
      const parts = await fetchFeedParts();
      const okParts = parts.filter((p) => p.ok);
      for (const p of parts) {
        console.log(
          `${p.ok ? "✔" : "✖"} ${p.source.padEnd(5)} ${p.ok ? `${p.events.length} laporan` : p.meta.error}`,
        );
      }
      const { asFeed } = await loadTsModule("src/lib/feed.ts");
      feed =
        okParts.length > 0
          ? { ...asFeed(parts), mode: "snapshot", snapshotAt: new Date().toISOString() }
          : makeDemoFeed();
      if (okParts.length === 0) {
        console.warn("⚠ Semua sumber gagal — memakai data contoh agar build tetap jalan.");
        feed = makeDemoFeed();
      }
    } catch (err) {
      console.warn(`⚠ Gagal mengambil data live: ${err?.message ?? err}`);
      console.warn("  Memakai data contoh. Jalankan ulang saat jaringan tersedia.");
      feed = makeDemoFeed();
    }
  }

  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, JSON.stringify(feed));
  // Salinan yang di-bundle: dipakai sebagai data awal render (SSR & hidrasi
  // identik) dan cadangan saat sumber tidak terjangkau.
  await mkdir(dirname(seedFile), { recursive: true });
  await writeFile(seedFile, JSON.stringify(feed));
  const size = (JSON.stringify(feed).length / 1024).toFixed(1);
  console.log(
    `✔ ${feed.events.length} gempa → public/data/feed.json + src/data/snapshot.json (${size} kB, mode=${feed.mode})`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
