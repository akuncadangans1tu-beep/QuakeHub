"use client";

import { formatNumber, formatJakarta, formatDepth, magColor, magClass } from "@/lib/geo";
import { magnitudeHistogram, type ActivityBucket } from "@/lib/filters";
import type { Quake } from "@/lib/types";
import Link from "next/link";
import { quakeHref } from "@/lib/config";

/* -------------------------------------------------------------------------- */
/*  Aktivitas per jam                                                          */
/* -------------------------------------------------------------------------- */

export function ActivityChart({ buckets }: { buckets: ActivityBucket[] }) {
  const max = Math.max(1, ...buckets.map((b) => b.count));
  return (
    <div>
      <div className="flex h-24 items-end gap-[3px]" role="img" aria-label="Jumlah gempa per jam">
        {buckets.map((b) => {
          const h = b.count === 0 ? 3 : Math.max(8, (b.count / max) * 100);
          return (
            <div key={b.key} className="group relative flex h-full flex-1 items-end">
              <div
                className="w-full rounded-t-[2px] transition-all duration-300"
                style={{
                  height: `${h}%`,
                  background:
                    b.maxMag >= 5
                      ? "linear-gradient(to top,#f59e0b,#fbbf24)"
                      : b.count === 0
                        ? "rgba(148,163,184,.14)"
                        : "linear-gradient(to top,#0f766e,#34d399)",
                }}
              />
              <div className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1 hidden -translate-x-1/2 rounded-md border border-white/10 bg-ink-900 px-1.5 py-1 text-center text-[9px] whitespace-nowrap shadow-xl group-hover:block">
                <div className="font-mono font-semibold text-slate-200">{b.count} gempa</div>
                <div className="text-slate-500">
                  {b.maxMag > 0 ? `maks M ${b.maxMag.toFixed(1)} · ` : ""}
                  {b.label} WIB
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between font-mono text-[8.5px] text-slate-600">
        <span>-24 jam</span>
        <span>-12 jam</span>
        <span>sekarang</span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Distribusi magnitudo                                                       */
/* -------------------------------------------------------------------------- */

export function MagnitudeBars({ events }: { events: Quake[] }) {
  const bins = magnitudeHistogram(events);
  const max = Math.max(1, ...bins.map((b) => b.count));
  return (
    <div className="space-y-1.5">
      {bins.map((b) => (
        <div key={b.label} className="flex items-center gap-2">
          <span className="w-7 shrink-0 font-mono text-[9.5px] text-slate-500">{b.label}</span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/4">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.max(b.count ? 4 : 0, (b.count / max) * 100)}%`, background: b.color }}
            />
          </div>
          <span className="w-6 shrink-0 text-right font-mono text-[9.5px] text-slate-400">
            {b.count}
          </span>
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Sorotan gempa terkuat                                                      */
/* -------------------------------------------------------------------------- */

export function Highlights({ events }: { events: Quake[] }) {
  const top = [...events]
    .sort((a, b) => b.magnitude - a.magnitude || +new Date(b.time) - +new Date(a.time))
    .slice(0, 4);

  if (top.length === 0) {
    return <p className="py-4 text-center text-[11px] text-slate-500">Belum ada data.</p>;
  }

  return (
    <ol className="space-y-1">
      {top.map((q, i) => {
        const mc = magClass(q.magnitude);
        return (
          <li key={q.id}>
            <Link
              href={quakeHref(q.id)}
              className="focus-ring group flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 transition hover:bg-white/4"
            >
              <span className="w-3 shrink-0 font-mono text-[9px] text-slate-600">{i + 1}</span>
              <span
                className="w-10 shrink-0 text-right font-mono text-sm font-bold tabular-nums"
                style={{ color: mc.color }}
              >
                {q.magnitude.toFixed(1)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11.5px] font-medium text-slate-200 group-hover:text-white">
                  {q.place}
                </span>
                <span className="block text-[9.5px] text-slate-500">
                  {formatDepth(q.depth)} · {formatJakarta(q.time, false)}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/* -------------------------------------------------------------------------- */
/*  Status sumber                                                              */
/* -------------------------------------------------------------------------- */

export function SourceStatus({
  meta,
}: {
  meta: { source: string; ok: boolean; count: number; ms?: number; error?: string }[];
}) {
  const total = meta.reduce((s, m) => s + m.count, 0);
  return (
    <div className="space-y-1.5">
      {meta.map((m) => (
        <div key={m.source} className="flex items-center gap-2 text-[10.5px]">
          <span
            className={`size-1.5 shrink-0 rounded-full ${m.ok ? "bg-mint-400" : "bg-rose-400"}`}
            title={m.ok ? "OK" : m.error}
          />
          <span className="w-10 font-mono font-semibold text-slate-300">{m.source}</span>
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/5">
            <div
              className={`h-full rounded-full ${m.ok ? "bg-mint-400/60" : "bg-rose-400/40"}`}
              style={{ width: `${total ? (m.count / total) * 100 : 0}%` }}
            />
          </div>
          <span className="w-14 text-right font-mono text-[9.5px] text-slate-500">
            {m.ok ? `${formatNumber(m.count)}` : "offline"}
          </span>
        </div>
      ))}
      {meta.length === 0 && (
        <p className="text-[10px] text-slate-500">Data contoh — tanpa koneksi ke sumber.</p>
      )}
    </div>
  );
}
