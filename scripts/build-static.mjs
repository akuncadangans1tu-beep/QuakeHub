#!/usr/bin/env node
/**
 * Build statis lengkap (untuk GitHub Pages / hosting statis):
 *
 *   1. ambil snapshot data gempa → public/data/feed.json + src/data/snapshot.json
 *   2. `next build` dengan output: export — route API dinamis diparkir dan
 *      halaman detail disetel ke force-static selama build
 *
 * Base path diambil dari NEXT_PUBLIC_BASE_PATH (mis. /QuakeHub untuk project
 * site), atau argumen pertama:
 *
 *   node scripts/build-static.mjs              # base path dari env (default "")
 *   node scripts/build-static.mjs /QuakeHub    # project site GitHub Pages
 */
import { spawn } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readRouteFile, writeSegmentMode } from "./set-segment-mode.mjs";


const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const basePath = process.argv[2] ?? process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const env = {
  ...process.env,
  QUAKEHUB_STATIC: "1",
  NEXT_PUBLIC_QUAKEHUB_STATIC: "1",
  NEXT_PUBLIC_BASE_PATH: basePath,
};

function run(cmd, args) {
  return new Promise((res) => {
    const child = spawn(cmd, args, { cwd: root, stdio: "inherit", env });
    child.on("close", (code) => res(code ?? 1));
    child.on("error", () => res(1));
  });
}

console.log(`▸ Base path: ${basePath || "(root)"}`);

// Halaman detail wajib sepenuhnya statis saat `output: export`.
const routeFileBackup = await readRouteFile().catch(() => null);
await writeSegmentMode("force-static").catch(() => {});

let buildCode = 1;
try {
  const dataCode = await run(process.execPath, ["scripts/build-static-data.mjs"]);
  if (dataCode !== 0) throw new Error("snapshot data gagal dibuat");

  buildCode = await run(process.execPath, [
    "scripts/without-api-route.mjs",
    "--",
    resolve(root, "node_modules/.bin/next"),
    "build",
  ]);
} finally {
  if (routeFileBackup) {
    const { writeFile } = await import("node:fs/promises");
    await writeFile(resolve(root, "src/app/gempa/[id]/page.tsx"), routeFileBackup);
  }
}

if (buildCode === 0) console.log(`\n✔ Selesai — hasil build statis ada di ./out`);
process.exit(buildCode);
