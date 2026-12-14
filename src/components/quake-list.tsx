"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  depthClass,
  distanceLabel,
  formatDepth,
  formatTimeShort,
  magClass,
} from "@/lib/geo";
import { HOME } from "@/lib/filters";
import { SOURCES, type Quake } from "@/lib/types";
import { TimeAgo } from "./atoms";
import { IconAlert, IconDepth, IconMapPin, IconWave } from "./icons";
import { useNowValue } from "./now-context";
import { quakeHref } from "@/lib/config";

const TSUNAMI_HINT = "status tsunami mengikuti peringatan resmi sumber";

function dayKey(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}

function QuakeRow({
  quake,
  index,
  selected,
  onSelect,
  isNew,
}: {
  quake: Quake;
  index: number;
  selected: boolean;
  onSelect: (id: string) => void;
  isNew: boolean;
}) {
  const now = useNowValue();
  void now;
  const mc = magClass(quake.magnitude);
  const dc = depthClass(quake.depth);
  const varCount = quake.variants?.length ?? 0;

  return (
    <li
      className={`group relative border-l-2 transition-colors ${
        selected ? "border-l-mint-400 bg-mint-400/6" : "border-l-transparent hover:bg-white/4"
      }`}
      style={{ animationDelay: `${Math.min(index, 12) * 22}ms` }}
    >
      <div
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        aria-label={`Fokuskan gempa M ${quake.magnitude.toFixed(1)} di ${quake.place}`}
        onClick={() => onSelect(quake.id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect(quake.id);
          }
        }}
        className="focus-ring flex cursor-pointer items-stretch gap-3 rounded-md px-3 py-2.5"
      >
        <span
          className="grid size-11 shrink-0 place-items-center rounded-xl border font-mono text-sm font-bold tabular-nums"
          style={{
            color: mc.color,
            borderColor: `${mc.color}3d`,
            background: `${mc.color}14`,
          }}
        >
          {quake.magnitude.toFixed(1)}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold text-slate-100">
              {quake.place}
            </span>
            {isNew && (
              <span className="shrink-0 rounded bg-mint-400/15 px-1 py-px text-[8px] font-bold tracking-wider text-mint-300 uppercase">
                baru
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] text-slate-500">
            <span className="font-mono tabular-nums text-slate-400" suppressHydrationWarning>
              <TimeAgo iso={quake.time} /> · {formatTimeShort(quake.time)} WIB
            </span>
            <span className="inline-flex items-center gap-1" title={dc.description}>
              <IconDepth className="size-3" style={{ color: dc.color }} />
              {formatDepth(quake.depth)}
            </span>
            <span className="hidden items-center gap-1 sm:inline-flex">
              <IconMapPin className="size-3" />
              {distanceLabel(quake.latitude, quake.longitude, HOME)}
            </span>
            {quake.tsunami && (
              <span className="inline-flex items-center gap-0.5 font-semibold text-rose-300">
                <IconWave className="size-3" /> tsunami
              </span>
            )}
            {quake.felt && (
              <span className="inline-flex items-center gap-0.5 text-amber-300/90">
                <IconAlert className="size-3" /> dirasakan
              </span>
            )}
            {varCount > 1 && (
              <span
                className="inline-flex items-center gap-0.5 rounded bg-white/6 px-1 py-px font-mono text-[9px] text-slate-400"
                title={`Dilaporkan oleh: ${quake.variants?.map((v) => v.source).join(", ")}`}
              >
                {varCount} sumber
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end justify-between gap-1">
          <span
            className="rounded-full border px-1.5 py-0.5 text-[9px] font-bold tracking-wide uppercase"
            style={{
              color: SOURCES[quake.source].accent,
              borderColor: `${SOURCES[quake.source].accent}30`,
            }}
          >
            {SOURCES[quake.source].name}
          </span>
          <Link
            href={quakeHref(quake.id)}
            onClick={(e) => e.stopPropagation()}
            className="focus-ring rounded text-[10px] font-medium text-slate-500 transition hover:text-mint-300"
          >
            detail →
          </Link>
        </div>
      </div>
    </li>
  );
}

export function QuakeList({
  events,
  selectedId,
  onSelect,
  freshIds,
  loading,
}: {
  events: Quake[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  freshIds: Set<string>;
  loading?: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  useEffect(() => {
    if (!autoScroll || !selectedId) return;
    const el = scrollRef.current?.querySelector<HTMLElement>(
      `[data-quake-id="${CSS.escape(selectedId)}"]`,
    );
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId, autoScroll]);

  const groups = useMemo(() => {
    const map = new Map<string, Quake[]>();
    for (const q of events) {
      const key = dayKey(q.time);
      const arr = map.get(key) ?? [];
      arr.push(q);
      map.set(key, arr);
    }
    return [...map.entries()];
  }, [events]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/8 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-xs font-bold tracking-[0.14em] text-slate-300 uppercase">
            Daftar gempa
          </h2>
          <span className="rounded-full bg-white/6 px-1.5 py-px font-mono text-[10px] text-slate-400">
            {events.length}
          </span>
        </div>
        <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-slate-500 select-none">
          <input
            type="checkbox"
            checked={autoScroll}
            onChange={(e) => setAutoScroll(e.target.checked)}
            className="size-3 accent-emerald-400"
          />
          ikuti pilihan
        </label>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {loading && events.length === 0 && (
          <div className="space-y-3 p-3.5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex animate-pulse gap-3">
                <div className="size-11 shrink-0 rounded-xl bg-white/6" />
                <div className="flex-1 space-y-2 py-1">
                  <div className="h-3 w-3/4 rounded bg-white/6" />
                  <div className="h-2 w-1/2 rounded bg-white/4" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && events.length === 0 && (
          <div className="grid place-items-center px-6 py-14 text-center">
            <span className="grid size-11 place-items-center rounded-full border border-white/10 bg-white/4">
              <IconMapPin className="size-5 text-slate-500" />
            </span>
            <p className="mt-3 text-xs font-semibold text-slate-300">Tidak ada gempa yang cocok</p>
            <p className="mt-1 max-w-[22rem] text-[11px] leading-relaxed text-slate-500">
              Coba turunkan magnitudo minimum, perluas rentang waktu, atau aktifkan sumber lain.
            </p>
          </div>
        )}

        {groups.map(([day, items]) => (
          <Fragment key={day}>
            <div className="sticky top-0 z-10 flex items-center gap-2 border-y border-white/6 bg-ink-900/95 px-3.5 py-1.5 backdrop-blur">
              <span className="text-[10px] font-semibold tracking-[0.12em] text-slate-500 uppercase">
                {day}
              </span>
              <span className="h-px flex-1 bg-white/6" />
              <span className="font-mono text-[10px] text-slate-600">{items.length}</span>
            </div>
            <ul>
              {items.map((q, i) => (
                <div key={q.id} data-quake-id={q.id}>
                  <QuakeRow
                    quake={q}
                    index={i}
                    selected={q.id === selectedId}
                    onSelect={onSelect}
                    isNew={freshIds.has(q.id)}
                  />
                </div>
              ))}
            </ul>
          </Fragment>
        ))}
      </div>

      <div className="shrink-0 border-t border-white/8 px-3.5 py-2 text-[9.5px] leading-relaxed text-slate-600">
        Waktu dalam WIB (UTC+7) · klik baris untuk fokus di peta ·{" "}
        <span className="text-slate-500">{TSUNAMI_HINT}</span>
      </div>
    </div>
  );
}
