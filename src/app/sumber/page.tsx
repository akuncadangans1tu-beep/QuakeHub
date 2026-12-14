import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ACTIVE_SOURCES, ALL_SOURCE_IDS, SOURCES, type SourceId } from "@/lib/types";
import { loadFeedSafe } from "@/lib/load";
import { IS_STATIC_BUILD, quakeHref } from "@/lib/config";
import { formatJakarta } from "@/lib/geo";
import { IconArrowUpRight, IconExternal, IconPulse } from "@/components/icons";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Sumber data gempa",
  description:
    "Daftar sumber data gempa yang digunakan QuakeHub: BMKG (Indonesia), USGS, EMSC, GFZ, Geoscience Australia, dan JMA.",
};

const ENDPOINTS: Record<SourceId, { label: string; url: string; cadence: string }> = {
  BMKG: {
    label: "data.bmkg.go.id/DataMKG/TEWS",
    url: "https://data.bmkg.go.id/DataMKG/TEWS/",
    cadence: "Notifikasi gempa terkini & dirasakan, diperbarui tiap gempa",
  },
  USGS: {
    label: "earthquake.usgs.gov — all_day.geojson",
    url: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson",
    cadence: "Feed global, pembaruan ±1 menit",
  },
  EMSC: {
    label: "seismicportal.eu — FDSN event query",
    url: "https://www.seismicportal.eu/fdsnws/event/1/query",
    cadence: "Feed global, pembaruan ±1–2 menit",
  },
  GFZ: { label: "geofon.gfz-potsdam.de", url: "https://geofon.gfz-potsdam.de/", cadence: "Belum terhubung" },
  GA: { label: "earthquakes.ga.gov.au", url: "https://earthquakes.ga.gov.au/", cadence: "Belum terhubung" },
  JMA: { label: "jma.go.jp", url: "https://www.jma.go.jp/", cadence: "Belum terhubung" },
};

const STATUS_LABEL: Record<string, string> = {
  EMSC: "Aktif",
  BMKG: "Aktif",
  USGS: "Aktif",
};

export default function SumberPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-7 sm:px-6">
      <nav className="text-[10.5px] text-slate-500">
        <Link href="/" className="focus-ring rounded hover:text-mint-300">
          Dasbor
        </Link>{" "}
        / <span className="text-slate-400">Sumber data</span>
      </nav>

      <header className="mt-3 max-w-2xl">
        <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Sumber data gempa
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-slate-400">
          QuakeHub tidak membuat data seismik sendiri. Kami mengumpulkan laporan dari beberapa
          jaringan pemantau gempa, menormalkan formatnya, lalu menggabungkan laporan yang
          merujuk ke kejadian yang sama.
        </p>
        {IS_STATIC_BUILD && (
          <p className="mt-3 rounded-lg border border-sky-400/20 bg-sky-400/8 px-3 py-2 text-[11px] leading-relaxed text-sky-200/90">
            <strong className="font-semibold">Build statis (GitHub Pages).</strong> Tidak ada
            server sendiri, jadi data diambil langsung oleh browser. USGS mengizinkan CORS
            sehingga selalu bekerja; BMKG memblokir CORS di asalnya dan EMSC diakses lewat proxy
            publik, jadi keduanya bergantung pada proxy tersebut. Snapshot terakhir tetap
            ditampilkan bila semuanya gagal.
          </p>
        )}
        <Suspense fallback={null}>
          <FeedNotes />
        </Suspense>
      </header>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {ALL_SOURCE_IDS.map((id) => {
          const s = SOURCES[id];
          const active = ACTIVE_SOURCES.includes(id);
          return (
            <article key={id} className="panel relative overflow-hidden p-4">
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-0.5"
                style={{ background: s.accent, opacity: active ? 0.8 : 0.25 }}
              />
              <div className="flex items-start gap-3">
                <span
                  className="grid size-11 shrink-0 place-items-center rounded-xl font-display text-sm font-bold"
                  style={{ background: `${s.accent}18`, color: s.accent, boxShadow: `inset 0 0 0 1px ${s.accent}33` }}
                >
                  {s.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-sm font-bold text-white">{s.name}</h2>
                    <span
                      className="rounded-full px-1.5 py-px text-[8.5px] font-bold tracking-wider uppercase"
                      style={{
                        color: active ? "#34d399" : "#94a3b8",
                        background: active ? "rgba(52,211,153,.12)" : "rgba(148,163,184,.1)",
                      }}
                    >
                      {active ? STATUS_LABEL[id] : "Segera"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-500">{s.fullName}</p>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{s.description}</p>
                </div>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-white/6 pt-2.5 text-[10px]">
                <div>
                  <dt className="text-slate-600">Negara / wilayah</dt>
                  <dd className="mt-0.5 text-slate-300">{s.country}</dd>
                </div>
                <div>
                  <dt className="text-slate-600">Laporan diambil</dt>
                  <dd className="mt-0.5 font-mono text-slate-300">{active ? "live" : "—"}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-600">Endpoint</dt>
                  <dd className="mt-0.5 truncate font-mono text-[9.5px] text-slate-400">
                    {ENDPOINTS[id].label}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-600">Irama pembaruan</dt>
                  <dd className="mt-0.5 text-slate-400">{ENDPOINTS[id].cadence}</dd>
                </div>
              </dl>

              <div className="mt-3 flex items-center gap-2">
                <a
                  href={s.website}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="focus-ring flex items-center gap-1 rounded-md border border-white/10 bg-white/4 px-2 py-1 text-[10px] font-medium text-slate-300 transition hover:border-white/20 hover:text-white"
                >
                  Situs resmi <IconExternal className="size-3" />
                </a>
                <a
                  href={ENDPOINTS[id].url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="focus-ring flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium text-slate-500 transition hover:text-mint-300"
                >
                  API <IconArrowUpRight className="size-3" />
                </a>
              </div>
            </article>
          );
        })}
      </div>

      <section className="panel mt-4 p-5">
        <h2 className="font-display text-sm font-bold text-white">Bagaimana data digabungkan?</h2>
        <ol className="mt-2.5 space-y-2 text-[11.5px] leading-relaxed text-slate-400">
          <li>
            <strong className="text-slate-200">1. Ambil paralel.</strong> Server QuakeHub meminta
            data ke ketiga API pada saat halaman dibuka, dengan cache 45 detik agar API publik
            tidak dibanjiri permintaan.
          </li>
          <li>
            <strong className="text-slate-200">2. Normalisasi.</strong> Format XML BMKG, GeoJSON
            USGS, dan FDSN EMSC dipetakan ke satu model: waktu, magnitudo, koordinat, kedalaman,
            lokasi, status tsunami.
          </li>
          <li>
            <strong className="text-slate-200">3. Dedupe.</strong> Kejadian dianggap sama bila
            selisih waktu ≤ 90 detik dan jarak episentrum ≤ 120 km. Laporan BMKG diprioritaskan
            untuk gempa di Indonesia, sedangkan magnitudo tertinggi dipakai sebagai nilai utama.
          </li>
          <li>
            <strong className="text-slate-200">4. Transparan.</strong> Semua versi tetap
            ditampilkan di halaman detail tiap gempa, lengkap dengan selisih magnitudo dan
            kedalaman antar sumber.
          </li>
        </ol>
      </section>

      <Suspense fallback={<StatusSkeleton />}>
        <FetchStatus />
      </Suspense>
    </main>
  );
}

async function FeedNotes() {
  const { demo } = await loadFeedSafe();
  if (demo) {
    return (
      <p className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/8 px-3 py-2 text-[11px] text-amber-200/90">
        Sumber tidak dapat dijangkau saat ini, jadi aplikasi menampilkan data cadangan/contoh.
      </p>
    );
  }
  return null;
}

async function FetchStatus() {
  const { feed } = await loadFeedSafe();
  return (
    <section className="panel mt-4 p-5">
      <h2 className="font-display text-sm font-bold text-white">Status pengambilan terakhir</h2>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {feed.meta.length === 0 && (
          <span className="chip">Data cadangan — sumber tidak terjangkau</span>
        )}
        {feed.meta.map((m) => (
          <span
            key={m.source}
            className="chip"
            title={m.ok ? undefined : m.error ?? "gagal"}
          >
            <span className={`size-1.5 rounded-full ${m.ok ? "bg-mint-400" : "bg-rose-400"}`} />
            {m.source}: {m.ok ? `${m.count} laporan · ${m.ms ?? 0} ms` : "gagal"}
            {!m.ok && m.error && (
              <span className="ml-1 max-w-[220px] truncate text-[9.5px] text-rose-300/70">
                {m.error}
              </span>
            )}
          </span>
        ))}
        <span className="chip">
          <IconPulse className="size-3 text-mint-300" />
          {formatJakarta(feed.generatedAt)} WIB
        </span>
      </div>
    </section>
  );
}

function StatusSkeleton() {
  return (
    <section className="panel mt-4 animate-pulse p-5">
      <div className="h-3 w-40 rounded bg-white/8" />
      <div className="mt-3 h-5 w-72 rounded bg-white/5" />
    </section>
  );
}
