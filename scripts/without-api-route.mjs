#!/usr/bin/env node
/**
 * Menjalankan perintah build statis dengan route API dinamis diparkir sementara,
 * karena `output: export` tidak mendukung route dinamis.
 *
 *   node scripts/without-api-route.mjs -- next build
 */
import { spawn } from "node:child_process";
import { rename } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dir = resolve(root, "src/app/api/events");
const parked = resolve(root, ".parked-api-events");

const sep = process.argv.indexOf("--");
const cmd = sep === -1 ? "next build" : process.argv.slice(sep + 1).join(" ");

const moved = await rename(dir, parked).then(
  () => true,
  () => false,
);

const run = () =>
  new Promise((res) => {
    const child = spawn(cmd, { cwd: root, stdio: "inherit", shell: true, env: process.env });
    child.on("close", (code) => res(code ?? 1));
    child.on("error", () => res(1));
  });

const code = await run();

if (moved) await rename(parked, dir).catch(() => {});

if (!process.argv.includes("--quiet")) {
  console.log(moved ? "\n✔ Route API dinamis dikembalikan." : "\nℹ Tidak ada route API yang perlu diparkir.");
}
process.exit(code);
