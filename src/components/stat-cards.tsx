"use client";

import Link from "next/link";
import {
  formatDepth,
  formatJakarta,
  magClass,
  relativeTime,
} from "@/lib/geo";
import type { Quake } from "@/lib/types";
import { useNowValue } from "./now-context";
import { SourceBadge } from "./atoms";
import { IconAlert, IconClock, IconDepth, IconFlame, IconPulse } from "./icons";
import { quakeHref } from "@/lib/config";

function CardShell({
  icon,
  label,
  accent,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  accent: string;
  children: React.ReactNode;
}) {
  return (
    <div className="panel relative overflow-hidden p-3.5">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-70"
        style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
      />
      <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
        <span style={{ color: accent }}>{icon}</span>
        {label}
      </div>
      <div className="mt-2">{children}</div>
    </div>
  );
}

export function StatCards({
  events,
  strongest,
  newest,
}: {
  events: Quake[];
  strongest: Quake | null;
  newest: Quake | null;
}) {
  const now = useNowValue();
  const lastHour = events.filter((e) => now - +new Date(e.time) <= 3_600_000).length;
  const last24h = events.filter((e) => now - +new Date(e.time) <= 86_400_000).length;
  const mag5 = events.filter((e) => e.magnitude >= 5).length;
  const biggest = strongest;

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <CardShell
        icon={<IconPulse className="size-3.5" />}
        label="Gempa terpantau"
        accent="#34d399"
      >
        <div className="flex items-end gap-2">
          <span className="font-display text-3xl font-bold tracking-tight text-white">
            {events.length}
          </span>
          <span className="mb-1 text-[11px] text-slate-500">event</span>
        </div>
        <p className="mt-0.5 text-[11px] text-slate-500">
          <span className="font-mono text-mint-300">{lastHour}</span> dalam 1 jam ·{" "}
          <span className="font-mono text-slate-400">{last24h}</span> dalam 24 jam
        </p>
      </CardShell>

      <CardShell
        icon={<IconFlame className="size-3.5" />}
        label="Terkuat"
        accent={biggest?.magnitude ? magClass(biggest.magnitude).color : "#64748b"}
      >
        {biggest ? (
          <Link href={quakeHref(biggest.id)} className="focus-ring group block rounded-md">
            <div className="flex items-end gap-2">
              <span
                className="font-display text-3xl font-bold tracking-tight"
                style={{ color: magClass(biggest.magnitude).color }}
              >
                M {biggest.magnitude.toFixed(1)}
              </span>
              <span className="mb-1 text-[11px] text-slate-500">
                {magClass(biggest.magnitude).label}
              </span>
            </div>
            <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400 transition group-hover:text-slate-200">
              {biggest.place}
            </p>
          </Link>
        ) : (
          <span className="text-sm text-slate-500">—</span>
        )}
      </CardShell>

      <CardShell icon={<IconAlert className="size-3.5" />} label="M ≥ 5,0" accent="#f59e0b">
        <div className="flex items-end gap-2">
          <span className="font-display text-3xl font-bold tracking-tight text-white">{mag5}</span>
          <span className="mb-1 text-[11px] text-slate-500">berpotensi dirasakan</span>
        </div>
        <p className="mt-0.5 text-[11px] text-slate-500">
          {events.filter((e) => e.tsunami).length} laporan dengan peringatan tsunami
        </p>
      </CardShell>

      <CardShell icon={<IconDepth className="size-3.5" />} label="Terbaru" accent="#38bdf8">
        {newest ? (
          <Link
            href={quakeHref(newest.id)}
            className="focus-ring group block rounded-md"
            suppressHydrationWarning
          >
            <div className="flex items-center gap-1.5">
              <span className="font-display text-lg font-bold tracking-tight text-white" suppressHydrationWarning>
                {relativeTime(newest.time, now)}
              </span>
              <SourceBadge source={newest.source} />
            </div>
            <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400 transition group-hover:text-slate-200">
              M {newest.magnitude.toFixed(1)} · {newest.place}
            </p>
          </Link>
        ) : (
          <span className="text-sm text-slate-500">—</span>
        )}
      </CardShell>
    </div>
  );
}

/** Kartu kompak untuk laman detail. */
export function MiniStat({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-white/8 bg-white/3 p-3">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.12em] text-slate-500 uppercase">
        {icon}
        {label}
      </div>
      <p className="mt-1 font-display text-xl font-bold text-white">{value}</p>
      {hint && <p className="mt-0.5 text-[10px] text-slate-500">{hint}</p>}
    </div>
  );
}

export function DeepestHint({ deepest }: { deepest: Quake | null }) {
  const now = useNowValue();
  if (!deepest) return null;
  return (
    <div className="flex items-center gap-2 rounded-xl border border-white/8 bg-white/3 px-3 py-2 text-[11px] text-slate-400">
      <IconDepth className="size-3.5 text-violet-400" />
      <span className="line-clamp-1">
        Terdalam: <strong className="font-semibold text-slate-200">{formatDepth(deepest.depth)}</strong>{" "}
        — {deepest.place}
      </span>
      <span className="ml-auto flex shrink-0 items-center gap-1 text-[10px] text-slate-500">
        <IconClock className="size-3" /> {relativeTime(deepest.time, now)} ·{" "}
        {formatJakarta(deepest.time, false)}
      </span>
    </div>
  );
}
