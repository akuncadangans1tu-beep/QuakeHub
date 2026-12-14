"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { useFeed, useMounted, usePersistentState } from "@/lib/hooks";
import { filterQuakes, sanitizeFilters } from "@/lib/filters";
import { depthClass, formatDepth, formatJakarta, magClass } from "@/lib/geo";
import { DEFAULT_FILTERS, RANGE_META, SOURCES, type QuakeFilters, type TimeRange } from "@/lib/types";

import { href } from "@/lib/config";
import { staticSnapshot } from "@/lib/load";
import { NowProvider, useNowValue } from "./now-context";
import { SourceBadge, TimeAgo } from "./atoms";
import { QuakeDetail } from "./quake-detail-sheet";
import { IconChevronDown, IconDepth, IconGlobe, IconMapPin, IconPulse } from "./icons";

const QuakeMap = dynamic(() => import("./quake-map"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-ink-900">
      <span className="size-7 animate-spin rounded-full border-2 border-white/10 border-t-mint-400" />
    </div>
  ),
});

const MIN_MAGS = [0, 2, 3, 4, 5, 6];

function FullMapInner() {
  const { feed: liveFeed, isLoading, isValidating } = useFeed();
  const feed = liveFeed ?? staticSnapshot();
  const isDemo = feed.mode === "demo";
  const [storedFilters, setFilters] = usePersistentState<QuakeFilters>(
    "quakehub:filters:v1",
    DEFAULT_FILTERS,
  );
  const filters = useMemo(() => sanitizeFilters(storedFilters), [storedFilters]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const now = useNowValue();

  const events = useMemo(() => filterQuakes(feed, filters, undefined, now), [feed, filters, now]);
  const selected = useMemo(
    () => events.find((e) => e.id === selectedId) ?? feed?.events.find((e) => e.id === selectedId) ?? null,
    [events, feed, selectedId],
  );

  const patch = useCallback(
    (p: Partial<QuakeFilters>) => setFilters({ ...filters, ...p }),
    [setFilters, filters],
  );

  const biggest = events[0] ? events.reduce((b, e) => (e.magnitude > b.magnitude ? e : b), events[0]) : null;

  return (
    <div className="flex h-dvh flex-col">
      <header className="z-[900] flex h-14 shrink-0 items-center gap-3 border-b border-white/8 bg-ink-950/85 px-3 backdrop-blur-xl sm:px-5">
        <Link href={href("/")} className="focus-ring flex items-center gap-2 rounded-lg">
          <span className="grid size-8 place-items-center rounded-lg bg-mint-400/15 ring-1 ring-mint-400/30">
            <IconPulse className="size-4 text-mint-300" />
          </span>
          <span className="font-display text-sm font-bold text-white">
            Quake<span className="text-mint-300">Hub</span>
          </span>
        </Link>
        <span className="hidden text-[10.5px] text-slate-500 sm:inline">Peta penuh</span>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/4 px-2 py-1 font-mono text-[10px] text-slate-400 sm:flex">
            {isLoading ? "memuat…" : `${events.length} gempa`}
          </span>
          <Link
            href="/"
            className="focus-ring rounded-lg border border-white/10 bg-white/4 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-white/20 hover:text-white"
          >
            ← Dasbor
          </Link>
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <QuakeMap events={events} selectedId={selectedId} onSelect={setSelectedId} />

        {/* Panel kontrol mengambang */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[600] flex flex-wrap items-start gap-2 p-2.5 sm:p-3">
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-ink-900/92 p-1.5 shadow-xl backdrop-blur-xl">
            <div className="flex overflow-hidden rounded-lg bg-white/4 p-0.5">
              {(Object.keys(RANGE_META) as TimeRange[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => patch({ range: r })}
                  aria-pressed={filters.range === r}
                  className={`focus-ring rounded-md px-2 py-1 text-[10.5px] font-medium transition ${
                    filters.range === r ? "bg-mint-400/18 text-mint-300" : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {RANGE_META[r].short}
                </button>
              ))}
            </div>
            <div className="h-4 w-px bg-white/10" />
            <div className="flex items-center gap-1">
              <span className="pl-1 text-[9px] font-semibold tracking-wide text-slate-500 uppercase">M≥</span>
              {MIN_MAGS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => patch({ minMag: m })}
                  aria-pressed={filters.minMag === m}
                  className={`focus-ring rounded px-1.5 py-0.5 font-mono text-[10px] transition ${
                    filters.minMag === m ? "bg-white/12 text-white" : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {m === 0 ? "0" : m}
                </button>
              ))}
            </div>
          </div>

          <div className="pointer-events-auto relative rounded-xl border border-white/10 bg-ink-900/92 shadow-xl backdrop-blur-xl">
            <select
              value={filters.depth}
              onChange={(e) => patch({ depth: e.target.value as QuakeFilters["depth"] })}
              aria-label="Filter kedalaman"
              className="focus-ring appearance-none rounded-xl bg-transparent py-2 pr-7 pl-3 text-[10.5px] font-medium text-slate-300"
            >
              <option value="all" className="bg-ink-800">Semua kedalaman</option>
              <option value="shallow" className="bg-ink-800">Dangkal (&lt; 70 km)</option>
              <option value="intermediate" className="bg-ink-800">Menengah (70–300 km)</option>
              <option value="deep" className="bg-ink-800">Dalam (&gt; 300 km)</option>
            </select>
            <IconChevronDown className="pointer-events-none absolute top-1/2 right-2 size-3 -translate-y-1/2 text-slate-500" />
          </div>

          <div className="pointer-events-auto ml-auto hidden items-center gap-2 rounded-xl border border-white/10 bg-ink-900/92 px-2.5 py-2 shadow-xl backdrop-blur-xl md:flex">
            {(["EMSC", "BMKG", "USGS"] as const).map((s) => {
              const on = filters.sources.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() =>
                    patch({
                      sources: on
                        ? filters.sources.filter((x) => x !== s).length
                          ? filters.sources.filter((x) => x !== s)
                          : [s]
                        : [...filters.sources, s],
                    })
                  }
                  aria-pressed={on}
                  className={`focus-ring flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition ${
                    on ? "text-slate-200" : "text-slate-600 line-through"
                  }`}
                >
                  <span
                    className="size-1.5 rounded-full"
                    style={{ background: on ? SOURCES[s].accent : "#475569" }}
                  />
                  {s}
                </button>
              );
            })}
          </div>
        </div>

        {/* Legenda & info bawah */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[600] flex items-end justify-between gap-2 p-2.5">
          <div className="pointer-events-auto rounded-xl border border-white/10 bg-ink-900/90 px-3 py-2 backdrop-blur-md">
            <div className="flex items-center gap-2 text-[9.5px] text-slate-500">
              <IconGlobe className="size-3" />
              <span>Gempa {RANGE_META[filters.range].short} terakhir</span>
              {isDemo && (
                <span className="rounded bg-amber-400/15 px-1 py-px text-[8.5px] font-semibold tracking-wide text-amber-300 uppercase">
                  data contoh
                </span>
              )}
              {!isDemo && feed.mode === "snapshot" && (
                <span className="rounded bg-sky-400/15 px-1 py-px text-[8.5px] font-semibold tracking-wide text-sky-300 uppercase">
                  snapshot
                </span>
              )}
              <span className="text-slate-700">|</span>
              {isValidating ? (
                <span className="font-mono text-slate-400">menyegarkan…</span>
              ) : feed ? (
                <span className="font-mono text-slate-400">
                  diperbarui <TimeAgo iso={feed.generatedAt} />
                </span>
              ) : (
                <span className="font-mono text-slate-400">—</span>
              )}
            </div>
            {biggest && (
              <div className="mt-1 flex items-center gap-1.5 text-[10px] text-slate-400">
                <IconPulse className="size-3" style={{ color: magClass(biggest.magnitude).color }} />
                Terkuat M {biggest.magnitude.toFixed(1)} · {biggest.place}
              </div>
            )}
          </div>
        </div>

        {/* Panel detail kanan */}
        {selected && (
          <div className="absolute top-16 right-2.5 bottom-16 z-[650] w-[min(92vw,22rem)] overflow-y-auto rounded-2xl border border-white/10 bg-ink-900/95 shadow-2xl backdrop-blur-xl sm:right-3">
            <QuakeDetail quake={selected} onClose={() => setSelectedId(null)} compact />
            <div className="border-t border-white/8 p-3">
              <p className="text-[9px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
                Ringkas
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <SourceBadge source={selected.source} />
                <span className="chip">
                  <IconDepth className="size-3" style={{ color: depthClass(selected.depth).color }} />
                  {formatDepth(selected.depth)}
                </span>
                <span className="chip">
                  <IconMapPin className="size-3" />
                  {selected.latitude.toFixed(2)}, {selected.longitude.toFixed(2)}
                </span>
              </div>
              <p className="mt-2 flex items-center gap-1 text-[10px] text-slate-500">
                <TimeAgo iso={selected.time} />
                <span className="text-slate-700">·</span>
                {formatJakarta(selected.time)}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function FullMapPage() {
  return (
    <NowProvider>
      <FullMapInner />
    </NowProvider>
  );
}
