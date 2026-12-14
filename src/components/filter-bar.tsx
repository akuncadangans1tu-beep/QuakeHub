"use client";

import { useEffect, useRef, useState } from "react";
import {
  ACTIVE_SOURCES,
  ALL_SOURCE_IDS,
  DEPTH_OPTIONS,
  RANGE_META,
  SOURCES,
  SORT_OPTIONS,
  type QuakeFilters,
  type SourceId,
  type TimeRange,
} from "@/lib/types";
import { IconChevronDown, IconFilter, IconSearch, IconX } from "./icons";

const MAG_STEPS = [0, 2, 3, 4, 4.5, 5, 6];

export function FilterBar({
  filters,
  onChange,
  resultCount,
  totalCount,
}: {
  filters: QuakeFilters;
  onChange: (patch: Partial<QuakeFilters>) => void;
  resultCount: number;
  totalCount: number;
}) {
  const [showSources, setShowSources] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showSources) return;
    const onDoc = (e: MouseEvent) => {
      if (!popRef.current?.contains(e.target as Node)) setShowSources(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [showSources]);

  const toggleSource = (s: SourceId) => {
    const has = filters.sources.includes(s);
    const next = has
      ? filters.sources.filter((x) => x !== s)
      : ACTIVE_SOURCES.filter((x) => x === s || filters.sources.includes(x));
    onChange({ sources: next.length ? next : [s] });
  };

  const anyActive = filters.minMag > 0 || filters.depth !== "all" || filters.search || filters.tsunamiOnly;

  return (
    <div className="panel shrink-0 p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {/* Pencarian */}
        <div className="relative min-w-0 flex-1 basis-48">
          <IconSearch className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={filters.search}
            onChange={(e) => onChange({ search: e.target.value })}
            placeholder="Cari lokasi, wilayah, negara…"
            aria-label="Cari gempa"
            className="w-full rounded-lg border border-white/10 bg-ink-900/70 py-1.5 pr-7 pl-8 text-xs text-slate-200 placeholder:text-slate-600 focus:border-mint-400/50 focus:ring-1 focus:ring-mint-400/30 focus:outline-none"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onChange({ search: "" })}
              className="focus-ring absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-0.5 text-slate-500 hover:text-slate-200"
              aria-label="Hapus pencarian"
            >
              <IconX className="size-3" />
            </button>
          )}
        </div>

        {/* Rentang waktu */}
        <div className="flex overflow-hidden rounded-lg border border-white/10 bg-ink-900/70 p-0.5">
          {(Object.keys(RANGE_META) as TimeRange[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onChange({ range: r })}
              className={`focus-ring rounded-md px-2 py-1 text-[11px] font-medium transition ${
                filters.range === r
                  ? "bg-mint-400/15 text-mint-300 shadow-inner"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              aria-pressed={filters.range === r}
            >
              {RANGE_META[r].short}
            </button>
          ))}
        </div>

        {/* Sumber */}
        <div className="relative" ref={popRef}>
          <button
            type="button"
            onClick={() => setShowSources((v) => !v)}
            aria-expanded={showSources}
            className="focus-ring flex items-center gap-1.5 rounded-lg border border-white/10 bg-ink-900/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-white/20 hover:text-white"
          >
            <span className="flex -space-x-1">
              {filters.sources.map((s) => (
                <span
                  key={s}
                  className="size-2 rounded-full ring-1 ring-ink-900"
                  style={{ background: SOURCES[s].accent }}
                />
              ))}
            </span>
            Sumber
            <span className="font-mono text-[10px] text-slate-500">
              {filters.sources.length}
            </span>
            <IconChevronDown
              className={`size-3 transition ${showSources ? "rotate-180" : ""}`}
            />
          </button>

          {showSources && (
            <div className="absolute top-full left-0 z-40 mt-1.5 w-64 animate-fade-up rounded-xl border border-white/10 bg-ink-850/98 p-2 shadow-2xl backdrop-blur-xl">
              {ALL_SOURCE_IDS.map((s) => {
                const meta = SOURCES[s];
                const active = filters.sources.includes(s);
                const available = ACTIVE_SOURCES.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => available && toggleSource(s)}
                    disabled={!available}
                    className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                      available ? "hover:bg-white/6" : "cursor-not-allowed opacity-45"
                    }`}
                  >
                    <span
                      className={`grid size-3.5 shrink-0 place-items-center rounded border ${
                        active ? "border-transparent" : "border-white/25"
                      }`}
                      style={{ background: active ? meta.accent : "transparent" }}
                    >
                      {active && (
                        <svg viewBox="0 0 12 12" className="size-2.5 text-ink-950" fill="none">
                          <path d="M2 6.5 4.5 9 10 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-slate-200">
                        {meta.name}
                        {!available && (
                          <span className="rounded bg-white/8 px-1 text-[8px] uppercase tracking-wide text-slate-500">
                            segera
                          </span>
                        )}
                      </span>
                      <span className="block truncate text-[9.5px] text-slate-500">
                        {meta.country}
                      </span>
                    </span>
                  </button>
                );
              })}
              <p className="mt-1 border-t border-white/8 px-2 pt-1.5 text-[9px] leading-relaxed text-slate-600">
                USGS, EMSC & BMKG aktif. Sumber lain menyusul.
              </p>
            </div>
          )}
        </div>

        {/* Sort */}
        <div className="relative">
          <select
            value={filters.sort}
            onChange={(e) => onChange({ sort: e.target.value as QuakeFilters["sort"] })}
            aria-label="Urutkan"
            className="focus-ring appearance-none rounded-lg border border-white/10 bg-ink-900/70 py-1.5 pr-7 pl-2.5 text-[11px] font-medium text-slate-300 hover:border-white/20 focus:border-mint-400/50"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value} className="bg-ink-800">
                {o.label}
              </option>
            ))}
          </select>
          <IconChevronDown className="pointer-events-none absolute top-1/2 right-2 size-3 -translate-y-1/2 text-slate-500" />
        </div>

        {/* Tsunami */}
        <button
          type="button"
          onClick={() => onChange({ tsunamiOnly: !filters.tsunamiOnly })}
          aria-pressed={filters.tsunamiOnly}
          className={`focus-ring rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
            filters.tsunamiOnly
              ? "border-rose-400/40 bg-rose-400/12 text-rose-300"
              : "border-white/10 bg-ink-900/70 text-slate-400 hover:border-white/20 hover:text-slate-200"
          }`}
        >
          Tsunami
        </button>
      </div>

      {/* Baris kedua: magnitudo, kedalaman, reset, hasil */}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[9px] font-semibold tracking-[0.12em] text-slate-500 uppercase">
            M ≥
          </span>
          <div className="flex gap-0.5 rounded-lg bg-ink-900/70 p-0.5">
            {MAG_STEPS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChange({ minMag: m })}
                aria-pressed={filters.minMag === m}
                className={`focus-ring rounded px-1.5 py-0.5 font-mono text-[10px] transition ${
                  filters.minMag === m
                    ? "bg-white/12 text-white"
                    : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {m === 0 ? "semua" : m.toFixed(1).replace(".0", "")}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[9px] font-semibold tracking-[0.12em] text-slate-500 uppercase">
            Kedalaman
          </span>
          <div className="flex gap-0.5 rounded-lg bg-ink-900/70 p-0.5">
            {DEPTH_OPTIONS.map((d) => (
              <button
                key={d.value}
                type="button"
                title={d.hint}
                onClick={() => onChange({ depth: d.value })}
                aria-pressed={filters.depth === d.value}
                className={`focus-ring rounded px-1.5 py-0.5 text-[10px] transition ${
                  filters.depth === d.value
                    ? "bg-white/12 text-white"
                    : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <span className="text-[10px] text-slate-500">
            <strong className="font-mono text-slate-300">{resultCount}</strong>
            <span className="text-slate-600"> / {totalCount}</span> gempa
          </span>
          {anyActive && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  minMag: 0,
                  depth: "all",
                  search: "",
                  tsunamiOnly: false,
                })
              }
              className="focus-ring flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] text-slate-400 transition hover:bg-white/6 hover:text-slate-200"
            >
              <IconX className="size-3" /> reset filter
            </button>
          )}
          <span className="hidden items-center gap-1 text-[9.5px] text-slate-600 sm:flex">
            <IconFilter className="size-3" />
            filter
          </span>
        </div>
      </div>
    </div>
  );
}
