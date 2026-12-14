"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFeed, usePersistentState } from "@/lib/hooks";
import { filterQuakes, hourlyActivity, sanitizeFilters, summarize } from "@/lib/filters";
import { staticSnapshot } from "@/lib/load";
import { href } from "@/lib/config";
import {
  DEFAULT_FILTERS,
  RANGE_META,
  type Quake,
  type QuakeFeed,
  type QuakeFilters,
} from "@/lib/types";
import { Header } from "./header";
import { ClientDate } from "./atoms";
import { StatCards } from "./stat-cards";
import { FilterBar } from "./filter-bar";
import { QuakeList } from "./quake-list";
import { QuakeDetail } from "./quake-detail-sheet";
import { ActivityChart, Highlights, MagnitudeBars, SourceStatus } from "./charts";
import { NowProvider, useNowValue } from "./now-context";
import { IconArrowUpRight, IconList, IconMap, IconChart, IconRefresh } from "./icons";

const QuakeMap = dynamic(() => import("./quake-map"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center rounded-2xl border border-white/8 bg-ink-900">
      <div className="flex flex-col items-center gap-2">
        <span className="size-7 animate-spin rounded-full border-2 border-white/10 border-t-mint-400" />
        <span className="text-[10px] tracking-wider text-slate-500 uppercase">Memuat peta…</span>
      </div>
    </div>
  ),
});

type MobileTab = "map" | "list" | "insight";

function Shell() {
  const { feed: liveFeed, isLoading, isValidating, refresh } = useFeed();
  const [storedFilters, setFilters] = usePersistentState<QuakeFilters>(
    "quakehub:filters:v1",
    DEFAULT_FILTERS,
  );
  const filters = useMemo(() => sanitizeFilters(storedFilters), [storedFilters]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<MobileTab>("map");
  const now = useNowValue();
  void now;

  // Render pertama memakai snapshot ter-bundle (identik di server & klien).
  // Setelah mount, SWR mengambil data live dan menggantikannya bila tersedia.
  const feed: QuakeFeed = liveFeed ?? staticSnapshot();
  const isDemo = feed?.mode === "demo";

  const events = useMemo(
    () => filterQuakes(feed, filters, undefined, now),
    [feed, filters, now],
  );

  const summary = useMemo(() => summarize(events, now), [events, now]);

  // Di ponsel: setelah memilih gempa dari daftar, bawa panel detail ke layar.
  const detailRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selectedId || tab !== "list") return;
    if (!window.matchMedia("(max-width: 1023px)").matches) return;
    const t = window.setTimeout(
      () => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      80,
    );
    return () => window.clearTimeout(t);
  }, [selectedId, tab]);
  const buckets = useMemo(() => hourlyActivity(events, now), [events, now]);

  const selected = useMemo(
    () => feed?.events.find((e) => e.id === selectedId) ?? null,
    [feed, selectedId],
  );

  // ID gempa yang baru muncul sejak muat sebelumnya → diberi tanda "baru".
  const previousIds = useRef<Set<string>>(new Set());
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!feed) return;
    if (previousIds.current.size === 0) {
      previousIds.current = new Set(feed.events.map((e) => e.id));
      return;
    }
    const fresh = feed.events.filter((e) => !previousIds.current.has(e.id)).map((e) => e.id);
    previousIds.current = new Set(feed.events.map((e) => e.id));
    if (fresh.length) setFreshIds(new Set(fresh));
  }, [feed]);

  const patch = useCallback(
    (p: Partial<QuakeFilters>) => setFilters({ ...filters, ...p }),
    [setFilters, filters],
  );

  // Di layar kecil, detail muncul tepat di bawah daftar — jangan pindah tab.
  const pick = useCallback((id: string) => setSelectedId(id), []);

  return (
    <div className="flex min-h-dvh flex-col">
      <Header
        generatedAt={feed?.generatedAt}
        isValidating={isValidating}
        onRefresh={() => refresh()}
        isDemo={isDemo}
        isSnapshot={feed?.mode === "snapshot"}
        snapshotAt={feed?.generatedAt}
      />

      <main className="mx-auto w-full max-w-[1600px] flex-1 px-3 py-3 sm:px-5 sm:py-4">
        <StatCards
          events={events}
          strongest={summary.strongest}
          newest={summary.newest}
        />

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 px-0.5">
          <h1 className="font-display text-sm font-semibold text-slate-200">
            Gempa bumi {RANGE_META[filters.range].label}
          </h1>
          <span className="text-[11px] text-slate-600">
            {isDemo ? (
              "data contoh (sumber tidak terjangkau)"
            ) : feed.mode === "snapshot" ? (
              <>
                {feed.events.length} gempa · snapshot <ClientDate iso={feed.generatedAt} />
              </>
            ) : (
              `${feed.events.length} gempa unik dari ${feed.meta.filter((m) => m.ok).length} sumber aktif`
            )}
          </span>
          <div className="ml-auto flex items-center gap-1.5">
            <Link
              href={href("/peta")}
              className="focus-ring flex items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-medium text-slate-400 transition hover:bg-white/6 hover:text-slate-200"
            >
              <IconMap className="size-3" /> peta penuh
            </Link>
            <Link
              href={href("/sumber")}
              className="focus-ring flex items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-medium text-slate-400 transition hover:bg-white/6 hover:text-slate-200"
            >
              <IconList className="size-3" /> sumber data
            </Link>
          </div>
        </div>

        <div className="mt-2">
          <FilterBar
            filters={filters}
            onChange={patch}
            resultCount={events.length}
            totalCount={feed?.events.length ?? 0}
          />
        </div>

        {/* Tab untuk layar kecil */}
        <div className="mt-3 flex gap-1 rounded-xl border border-white/8 bg-white/3 p-1 lg:hidden">
          {(
            [
              { id: "map", label: "Peta", icon: <IconMap className="size-3.5" /> },
              { id: "list", label: "Daftar", icon: <IconList className="size-3.5" /> },
              { id: "insight", label: "Analisis", icon: <IconChart className="size-3.5" /> },
            ] as { id: MobileTab; label: string; icon: React.ReactNode }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-pressed={tab === t.id}
              className={`focus-ring flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                tab === t.id ? "bg-ink-750 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] xl:grid-cols-[minmax(0,1fr)_minmax(360px,430px)_290px]">
          {/* KOLOM PETA & DETAIL */}
          <section
            className={`${tab === "map" ? "block" : "hidden"} lg:block lg:min-h-[calc(100dvh-21rem)]`}
          >
            <div className="flex h-[62dvh] min-h-[360px] flex-col gap-3 lg:h-full">
              <div className="min-h-0 flex-1">
                <QuakeMap
                  events={events}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  freshIds={freshIds}
                />
              </div>
              <div className="hidden max-h-[42%] overflow-y-auto rounded-2xl border border-white/8 bg-ink-850/70 xl:block">
                {selected ? (
                  <QuakeDetail quake={selected} onClose={() => setSelectedId(null)} />
                ) : (
                  <EmptyDetail />
                )}
              </div>
            </div>
          </section>

          {/* KOLOM DAFTAR */}
          <section className={`${tab === "list" ? "block" : "hidden"} lg:block`}>
            <div className="panel h-[62dvh] min-h-[360px] overflow-hidden lg:h-[calc(100dvh-21rem)]">
              <QuakeList
                events={events}
                selectedId={selectedId}
                onSelect={pick}
                freshIds={freshIds}
                loading={isLoading}
              />
            </div>
            <div ref={detailRef} className="mt-3 scroll-mt-32 overflow-hidden rounded-2xl border border-white/8 bg-ink-850/70 xl:hidden">
              {selected ? (
                <QuakeDetail quake={selected} onClose={() => setSelectedId(null)} />
              ) : (
                <EmptyDetail compact />
              )}
            </div>
          </section>

          {/* KOLOM ANALISIS */}
          <aside className={`${tab === "insight" ? "block" : "hidden"} space-y-3 lg:col-span-2 xl:col-span-1 xl:block`}>
            <div className="panel p-3.5">
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-[11px] font-bold tracking-[0.14em] text-slate-300 uppercase">
                  Aktivitas per jam
                </h2>
                <span className="font-mono text-[9.5px] text-slate-500">WIB</span>
              </div>
              <p className="mt-0.5 text-[10px] text-slate-500">
                {summary.last24h} gempa dalam 24 jam terakhir
              </p>
              <div className="mt-2.5">
                <ActivityChart buckets={buckets} />
              </div>
            </div>

            <div className="panel p-3.5">
              <h2 className="font-display text-[11px] font-bold tracking-[0.14em] text-slate-300 uppercase">
                Distribusi magnitudo
              </h2>
              <p className="mt-0.5 text-[10px] text-slate-500">
                {summary.total} gempa · {summary.mag5} berkekuatan M ≥ 5
              </p>
              <div className="mt-2.5">
                <MagnitudeBars events={events} />
              </div>
            </div>

            <div className="panel p-3.5">
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-[11px] font-bold tracking-[0.14em] text-slate-300 uppercase">
                  Terkuat periode ini
                </h2>
                <Link
                  href={href("/peta")}
                  className="focus-ring flex items-center gap-0.5 text-[9.5px] text-slate-500 transition hover:text-mint-300"
                >
                  peta <IconArrowUpRight className="size-2.5" />
                </Link>
              </div>
              <div className="mt-1.5">
                <Highlights events={events} />
              </div>
            </div>

            <div className="panel p-3.5">
              <h2 className="font-display text-[11px] font-bold tracking-[0.14em] text-slate-300 uppercase">
                Status sumber
              </h2>
              <div className="mt-2">
                <SourceStatus meta={feed?.meta ?? []} />
              </div>
              <div className="mt-2.5 flex items-center justify-between border-t border-white/6 pt-2 text-[9.5px] text-slate-500">
                <span>
                  {feed?.stats.merged ? `${feed.stats.merged} laporan ganda digabung` : "Dedupe lintas sumber aktif"}
                </span>
                <button
                  type="button"
                  onClick={() => refresh()}
                  className="focus-ring flex items-center gap-1 rounded px-1 py-0.5 transition hover:bg-white/6 hover:text-slate-300"
                >
                  <IconRefresh className={`size-2.5 ${isValidating ? "animate-spin" : ""}`} />
                  segarkan
                </button>
              </div>
            </div>
          </aside>
        </div>

        <footer className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/6 pt-3 text-[10px] text-slate-600">
          <span>QuakeHub · data gempa dari USGS, EMSC, BMKG</span>
          <span className="hidden sm:inline">·</span>
          <span>Bukan pengganti peringatan resmi BMKG/BNPB.</span>
          <Link href={href("/tentang")} className="ml-auto text-slate-500 transition hover:text-mint-300">
            Tentang & metodologi →
          </Link>
        </footer>
      </main>
    </div>
  );
}

function EmptyDetail({ compact }: { compact?: boolean }) {
  return (
    <div className={`grid place-items-center px-5 text-center ${compact ? "py-8" : "py-10"}`}>
      <span className="grid size-10 place-items-center rounded-full border border-white/10 bg-white/4">
        <IconMap className="size-4 text-slate-500" />
      </span>
      <p className="mt-2.5 text-[11.5px] font-semibold text-slate-300">Belum ada gempa dipilih</p>
      <p className="mt-1 max-w-[20rem] text-[10.5px] leading-relaxed text-slate-500">
        Klik salah satu penanda di peta atau baris di daftar untuk melihat magnitudo,
        kedalaman, koordinat, dan perbandingan antar sumber.
      </p>
    </div>
  );
}

export default function Dashboard() {
  return (
    <NowProvider>
      <Shell />
    </NowProvider>
  );
}
