"use client";

import { href } from "@/lib/config";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useFeed } from "@/lib/hooks";
import { findEvent } from "@/lib/slug";
import { makeDemoFeed } from "@/lib/demo";
import { makeFeed } from "@/lib/feed";
import { toView } from "@/lib/view";
import {
  bearingToCompass,
  depthClass,
  formatCoord,
  formatDepth,
  formatJakarta,
  formatUTC,
  haversineKm,
  magClass,
  tsunamiLabel,
} from "@/lib/geo";
import { HOME } from "@/lib/filters";
import { SOURCES, type Quake, type QuakeFeed } from "@/lib/types";
import { MiniStat } from "./stat-cards";
import { TimeAgo } from "./atoms";
import {
  IconArrowUpRight,
  IconDepth,
  IconExternal,
  IconGlobe,
  IconMapPin,
  IconPulse,
  IconWave,
} from "./icons";

export interface QuakeViewProps {
  initialId: string;
  initialFeed: QuakeFeed;
  initialDemo: boolean;
  /** Mode statis: halaman placeholder dihidrasi dengan data live setelah mount. */
  allowHydration: boolean;
}

export default function QuakeView(props: QuakeViewProps) {
  const { initialId, initialFeed, allowHydration } = props;
  const { feed: liveFeed } = useFeed();

  // Hydrasi klien: gabung live + snapshot (event lama tetap bisa dibuka).
  const mergedFeed = useMemo<QuakeFeed>(() => {
    if (!liveFeed) return initialFeed.events.length ? initialFeed : makeDemoFeed();
    const known = new Set(liveFeed.events.map((e) => e.id));
    const extra = initialFeed.events.filter((e) => !known.has(e.id));
    if (!extra.length) return liveFeed;
    return makeFeed(
      [...liveFeed.events, ...extra].sort((a, b) => +new Date(b.time) - +new Date(a.time)),
      liveFeed.meta,
      { mode: liveFeed.mode, snapshotAt: initialFeed.generatedAt },
    );
  }, [liveFeed, initialFeed]);

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const base = allowHydration && mounted ? mergedFeed : initialFeed;
  const quake = findEvent(base.events, initialId) ?? null;

  if (!quake) {
    if (!mounted) return <InvalidState />;
    return <NotFoundState />;
  }

  const { nearby, demo } = toView(quake, base, !!props.initialDemo || base.mode === "demo");
  const generatedAt = base.generatedAt;

  return <ViewBody quake={quake} nearby={nearby} demo={demo} generatedAt={generatedAt} />;
}

function ViewBody({
  quake,
  nearby,
  demo,
  generatedAt,
}: {
  quake: Quake;
  nearby: Quake[];
  demo: boolean;
  generatedAt: string;
}) {

  const mc = magClass(quake.magnitude);
  const dc = depthClass(quake.depth);
  const meta = SOURCES[quake.source];
  const distKm = haversineKm(HOME.lat, HOME.lon, quake.latitude, quake.longitude);
  const dir = bearingToCompass(HOME.lat, HOME.lon, quake.latitude, quake.longitude);


  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
      <nav className="flex items-center gap-2 text-[10.5px] text-slate-500">
        <Link href={href("/")} className="focus-ring rounded transition hover:text-mint-300">
          Dasbor
        </Link>
        <span>/</span>
        <Link href={href("/peta")} className="focus-ring rounded transition hover:text-mint-300">
          Peta
        </Link>
        <span>/</span>
        <span className="truncate text-slate-400">{quake.place}</span>
      </nav>

      {demo ? (
        <p className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/8 px-3 py-1.5 text-[10.5px] text-amber-200/90">
          Mode demo — sumber tidak dapat dihubungi. Data di halaman ini adalah contoh.
        </p>
      ) : (
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-white/8 bg-white/3 px-3 py-1.5 text-[10px] text-slate-500">
          <span>
            Data per <TimeAgo iso={generatedAt} /> · {formatJakarta(generatedAt)}
          </span>
          <span className="text-slate-700">·</span>
          <span>selalu cek pengumuman resmi BMKG/BNPB</span>
        </p>
      )}

      <header className="panel relative mt-4 overflow-hidden">
        <div
          className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full blur-[90px]"
          style={{ background: `${mc.color}26` }}
        />
        <div className="relative p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-bold tracking-[0.14em] uppercase"
              style={{ background: `${mc.color}1a`, color: mc.color }}
            >
              Magnitudo {mc.label}
            </span>
            <span className="chip">
              <span className="size-1 rounded-full" style={{ background: meta.accent }} />
              {meta.fullName}
            </span>
            {quake.tsunami && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-400/12 px-2 py-0.5 text-[10px] font-bold tracking-wider text-rose-300 uppercase">
                <IconWave className="size-3" /> peringatan tsunami
              </span>
            )}
            {quake.alert && (
              <span className="chip capitalize">alert PAGER: {quake.alert}</span>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-3">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.16em] text-slate-500 uppercase">
                Magnitudo
              </p>
              <p
                className="font-display text-6xl leading-none font-bold tracking-tight"
                style={{ color: mc.color }}
              >
                {quake.magnitude.toFixed(1)}
              </p>
              {quake.magType && (
                <p className="mt-1 font-mono text-[10px] text-slate-500">{quake.magType}</p>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-xl leading-snug font-semibold text-white sm:text-2xl">
                {quake.place}
              </h1>
              <p className="mt-1 text-xs text-slate-400" suppressHydrationWarning>
                <TimeAgo iso={quake.time} suppressHydrationWarning /> · {formatJakarta(quake.time)}
              </p>
              <p className="mt-1 max-w-xl text-[11.5px] leading-relaxed text-slate-500">
                {mc.meaning} Kedalaman {formatDepth(quake.depth)} ({dc.label.toLowerCase()}) —{" "}
                {dc.description}
              </p>
            </div>
          </div>
        </div>

        <div className="relative grid grid-cols-2 gap-px border-t border-white/8 bg-white/6 sm:grid-cols-4">
          {[
            {
              icon: <IconDepth className="size-3" />,
              label: "Kedalaman",
              value: formatDepth(quake.depth),
              hint: dc.label,
            },
            {
              icon: <IconMapPin className="size-3" />,
              label: "Koordinat",
              value: formatCoord(quake.latitude, quake.longitude),
              hint: `${Math.round(distKm)} km ${dir} dari ${HOME.name}`,
            },
            {
              icon: <IconGlobe className="size-3" />,
              label: "Waktu UTC",
              value: formatUTC(quake.time),
              hint: "Zulu / referensi global",
            },
            {
              icon: <IconPulse className="size-3" />,
              label: "Potensi tsunami",
              value: quake.tsunami ? "Peringatan aktif" : "Tidak berpotensi",
              hint: tsunamiLabel(quake),
            },
          ].map((s) => (
            <div key={s.label} className="bg-ink-900/90 p-3.5">
              <div className="flex items-center gap-1 text-[9px] font-semibold tracking-[0.12em] text-slate-500 uppercase">
                {s.icon}
                {s.label}
              </div>
              <p className="mt-1 truncate font-mono text-[11px] font-medium text-slate-200" title={s.value}>
                {s.value}
              </p>
              <p className="mt-0.5 line-clamp-2 text-[9.5px] leading-snug text-slate-500">{s.hint}</p>
            </div>
          ))}
        </div>
      </header>

      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          {quake.variants && quake.variants.length > 1 && (
            <section className="panel p-4">
              <h2 className="font-display text-[11px] font-bold tracking-[0.14em] text-slate-300 uppercase">
                Perbandingan laporan sumber
              </h2>
              <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">
                Gempa yang sama dilaporkan beberapa jaringan seismik dengan magnitudo dan
                kedalaman yang bisa berbeda. QuakeHub menggabungkannya menjadi satu kejadian dan
                menyimpan semua versi di bawah ini.
              </p>
              <div className="mt-3 overflow-hidden rounded-lg border border-white/8">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-white/4 text-[9.5px] tracking-wide text-slate-500 uppercase">
                    <tr>
                      <th className="px-3 py-1.5 font-semibold">Sumber</th>
                      <th className="px-2 py-1.5 text-right font-semibold">Mag</th>
                      <th className="px-2 py-1.5 text-right font-semibold">Kedalaman</th>
                      <th className="px-3 py-1.5 text-right font-semibold">Waktu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {quake.variants.map((v) => (
                      <tr key={v.source} className="border-t border-white/6">
                        <td className="px-3 py-1.5 font-semibold" style={{ color: SOURCES[v.source].accent }}>
                          {SOURCES[v.source].name}
                          {v.source === quake.source && (
                            <span className="ml-1.5 rounded bg-white/8 px-1 py-px text-[8px] font-medium tracking-wide text-slate-400 uppercase">
                              utama
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono text-slate-200">
                          {v.magnitude.toFixed(1)}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono text-slate-400">
                          {formatDepth(v.depth)}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono text-[10px] text-slate-500">
                          {formatJakarta(v.time, false)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="panel p-4">
            <h2 className="font-display text-[11px] font-bold tracking-[0.14em] text-slate-300 uppercase">
              Konteks & hal yang perlu diketahui
            </h2>
            <div className="mt-2.5 space-y-2 text-[11.5px] leading-relaxed text-slate-400">
              <p>
                Kekuatan gempa diukur dengan skala magnitudo momen (M<sub>w</sub>). Setiap
                kenaikan 1,0 magnitudo berarti energi yang dilepas sekitar 32 kali lebih besar.
                Magnitudo {quake.magnitude.toFixed(1)} termasuk kategori{" "}
                <strong className="font-semibold" style={{ color: mc.color }}>
                  {mc.label.toLowerCase()}
                </strong>
                .
              </p>
              <p>
                Kedalaman episentrum {formatDepth(quake.depth)} diklasifikasikan sebagai gempa{" "}
                {dc.label.toLowerCase()}. Semakin dangkal, semakin kuat guncangan di permukaan
                untuk magnitudo yang sama.
              </p>
              <p>
                Informasi tsunami resmi di Indonesia dikeluarkan BMKG dan BNPB. Status di
                QuakeHub hanya mengikuti tanda peringatan dari sumber data dan tidak menggantikan
                pengumuman resmi.
              </p>
            </div>
          </section>

          <section className="panel p-4">
            <h2 className="font-display text-[11px] font-bold tracking-[0.14em] text-slate-300 uppercase">
              Gempa lain di sekitar (300 km / 14 hari)
            </h2>
            {nearby.length === 0 ? (
              <p className="mt-2 text-[11px] text-slate-500">
                Tidak ada gempa lain yang tercatat di sekitar episentrum dalam jendela data ini.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-white/6">
                {nearby.map((n) => (
                  <li key={n.id}>
                    <Link
                      href={`/gempa/${encodeURIComponent(n.id)}`}
                      className="focus-ring group flex items-center gap-3 rounded-md py-2"
                    >
                      <span
                        className="w-11 shrink-0 text-right font-mono text-sm font-bold"
                        style={{ color: magClass(n.magnitude).color }}
                      >
                        {n.magnitude.toFixed(1)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[11.5px] text-slate-300 group-hover:text-white">
                          {n.place}
                        </span>
                        <span className="block font-mono text-[9.5px] text-slate-500">
                          {Math.round(haversineKm(quake.latitude, quake.longitude, n.latitude, n.longitude))} km ·
                          kedalaman {formatDepth(n.depth)} · {formatJakarta(n.time, false)}
                        </span>
                      </span>
                      <IconArrowUpRight className="size-3.5 shrink-0 text-slate-600 transition group-hover:text-mint-300" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <div className="panel p-4">
            <div className="flex items-center gap-2">
              <span
                className="grid size-9 place-items-center rounded-xl text-[11px] font-bold text-ink-950"
                style={{ background: meta.accent }}
              >
                {meta.name.slice(0, 2)}
              </span>
              <div>
                <p className="text-[11.5px] font-semibold text-slate-200">{meta.name}</p>
                <p className="text-[9.5px] text-slate-500">{meta.country}</p>
              </div>
            </div>
            <p className="mt-2.5 text-[10.5px] leading-relaxed text-slate-500">{meta.description}</p>
            <div className="mt-3 space-y-1.5">
              {quake.url && (
                <a
                  href={quake.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="focus-ring flex items-center justify-between gap-2 rounded-lg border border-mint-400/25 bg-mint-400/8 px-2.5 py-1.5 text-[10.5px] font-semibold text-mint-300 transition hover:bg-mint-400/15"
                >
                  Buka laporan sumber <IconExternal className="size-3" />
                </a>
              )}
              <a
                href={meta.website}
                target="_blank"
                rel="noreferrer noopener"
                className="focus-ring flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/4 px-2.5 py-1.5 text-[10.5px] font-medium text-slate-300 transition hover:bg-white/8"
              >
                Situs resmi {meta.name} <IconArrowUpRight className="size-3" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <MiniStat label="ID sumber" value={quake.sourceEventId.slice(0, 14)} hint="identitas di sumber" />
            <MiniStat
              label="Laporan"
              value={`${quake.variants?.length ?? 1} sumber`}
              hint="hasil dedupe"
            />
          </div>

          <div className="panel p-4">
            <h2 className="font-display text-[11px] font-bold tracking-[0.14em] text-slate-300 uppercase">
              Tautan
            </h2>
            <div className="mt-2 flex flex-col gap-1 text-[10.5px]">
              <Link href={href("/peta")} className="focus-ring rounded px-1 py-1 text-slate-400 transition hover:bg-white/6 hover:text-mint-300">
                → Lihat lokasi di peta penuh
              </Link>
              <Link href={href("/sumber")} className="focus-ring rounded px-1 py-1 text-slate-400 transition hover:bg-white/6 hover:text-mint-300">
                → Semua sumber data
              </Link>
              <Link href={href("/tentang")} className="focus-ring rounded px-1 py-1 text-slate-400 transition hover:bg-white/6 hover:text-mint-300">
                → Metodologi & skala magnitudo
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

function NotFoundState() {
  return (
    <main className="mx-auto grid min-h-[70dvh] max-w-lg place-items-center px-6 text-center">
      <div>
        <p className="font-mono text-[10px] tracking-[0.3em] text-mint-300 uppercase">404</p>
        <h1 className="mt-2 font-display text-2xl font-bold text-white">Gempa tidak ditemukan</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Kejadian ini mungkin sudah keluar dari jendela data terbaru (feed publik hanya
          menyimpan sekitar 24 jam).
        </p>
        <Link
          href={href("/")}
          className="focus-ring mt-5 inline-flex rounded-lg bg-mint-400/15 px-4 py-2 text-xs font-semibold text-mint-300 transition hover:bg-mint-400/25"
        >
          Kembali ke dasbor
        </Link>
      </div>
    </main>
  );
}

function InvalidState() {
  return (
    <main className="mx-auto grid min-h-[70dvh] max-w-lg place-items-center px-6">
      <span className="size-7 animate-spin rounded-full border-2 border-white/10 border-t-mint-400" />
    </main>
  );
}
