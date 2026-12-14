"use client";

import Link from "next/link";
import { useState } from "react";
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
import { SOURCES } from "@/lib/types";
import type { Quake } from "@/lib/types";
import { ClientDeviceTime, TimeAgo } from "./atoms";
import {
  IconArrowUpRight,
  IconCheck,
  IconCopy,
  IconCrosshair,
  IconDepth,
  IconExternal,
  IconMapPin,
  IconWave,
  IconX,
} from "./icons";
import { quakeHref } from "@/lib/config";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          /* abaikan */
        }
      }}
      className="focus-ring flex items-center gap-1 rounded-md border border-white/10 bg-white/4 px-1.5 py-1 text-[9.5px] text-slate-400 transition hover:border-white/20 hover:text-slate-200"
      title={`Salin ${label}`}
    >
      {copied ? <IconCheck className="size-3 text-mint-300" /> : <IconCopy className="size-3" />}
      {copied ? "tersalin" : label}
    </button>
  );
}

export function QuakeDetail({
  quake,
  onClose,
  compact = false,
}: {
  quake: Quake;
  onClose?: () => void;
  compact?: boolean;
}) {
  const mc = magClass(quake.magnitude);
  const dc = depthClass(quake.depth);
  const dist = haversineKm(HOME.lat, HOME.lon, quake.latitude, quake.longitude);
  const dir = bearingToCompass(HOME.lat, HOME.lon, quake.latitude, quake.longitude);
  const meta = SOURCES[quake.source];
  const variants = quake.variants ?? [];

  return (
    <div className="animate-fade-up">
      <div className="relative overflow-hidden border-b border-white/8 p-4 pb-3.5">
        <div
          className="pointer-events-none absolute -top-16 -right-12 size-40 rounded-full blur-3xl"
          style={{ background: `${mc.color}22` }}
        />
        <div className="relative flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className="grid size-14 shrink-0 place-items-center rounded-2xl border font-display text-xl font-bold"
              style={{
                color: mc.color,
                borderColor: `${mc.color}40`,
                background: `${mc.color}12`,
              }}
            >
              {quake.magnitude.toFixed(1)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="rounded-full px-1.5 py-0.5 text-[9px] font-bold tracking-wider uppercase"
                  style={{ background: `${mc.color}1c`, color: mc.color }}
                >
                  Magnitudo {mc.label}
                </span>
                {quake.tsunami && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-400/12 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-rose-300 uppercase">
                    <IconWave className="size-2.5" /> tsunami
                  </span>
                )}
              </div>
              <h3 className="mt-1 font-display text-[15px] leading-snug font-semibold text-white">
                {quake.place}
              </h3>
              <p className="mt-0.5 text-[10.5px] text-slate-500" suppressHydrationWarning>
                <TimeAgo iso={quake.time} /> · {formatJakarta(quake.time)}
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="focus-ring shrink-0 rounded-lg p-1 text-slate-500 transition hover:bg-white/6 hover:text-white"
              aria-label="Tutup detail"
            >
              <IconX className="size-4" />
            </button>
          )}
        </div>
      </div>

      <div className="space-y-3.5 p-4">
        <div className="grid grid-cols-2 gap-2">
          <Stat icon={<IconDepth className="size-3" />} label="Kedalaman" value={formatDepth(quake.depth)} hint={dc.label} />
          <Stat icon={<IconCrosshair className="size-3" />} label="Koordinat" value={formatCoord(quake.latitude, quake.longitude)} hint={`${dist.toFixed(0)} km ${dir} dari ${HOME.name}`} mono />
          <Stat icon={<IconMapPin className="size-3" />} label="Sumber" value={meta.name} hint={meta.fullName} />
          <Stat
            icon={<IconWave className="size-3" />}
            label="Potensi tsunami"
            value={quake.tsunami ? "Peringatan aktif" : "Tidak berpotensi"}
            hint={tsunamiLabel(quake)}
          />
        </div>

        <div className="rounded-xl border border-white/8 bg-white/3 p-3">
          <p className="text-[9px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
            Waktu kejadian
          </p>
          <div className="mt-1.5 grid gap-1 text-[10.5px]">
            <Row k="WIB (UTC+7)" v={formatJakarta(quake.time, false)} />
            <Row k="UTC" v={formatUTC(quake.time)} />
            <div className="flex items-baseline justify-between gap-3">
              <span className="shrink-0 text-slate-500">Waktu lokal perangkat</span>
              <ClientDeviceTime iso={quake.time} className="truncate text-right font-mono text-[10px] text-slate-300" />
            </div>
            {quake.updated && <Row k="Terakhir diperbarui" v={formatJakarta(quake.updated, false)} />}
          </div>
        </div>

        {variants.length > 1 && (
          <div className="rounded-xl border border-white/8 bg-white/3 p-3">
            <p className="text-[9px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
              Perbandingan antar sumber
            </p>
            <table className="mt-1.5 w-full text-[10.5px]">
              <thead>
                <tr className="text-left text-[9px] text-slate-600">
                  <th className="pb-1 font-medium">Sumber</th>
                  <th className="pb-1 text-right font-medium">Mag</th>
                  <th className="pb-1 text-right font-medium">Kedalaman</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((v) => (
                  <tr key={v.source} className="border-t border-white/5">
                    <td className="py-1">
                      <span
                        className="font-semibold"
                        style={{ color: SOURCES[v.source].accent }}
                      >
                        {SOURCES[v.source].name}
                      </span>
                    </td>
                    <td className="py-1 text-right font-mono text-slate-300">
                      {v.magnitude.toFixed(1)}
                    </td>
                    <td className="py-1 text-right font-mono text-slate-400">
                      {formatDepth(v.depth)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1.5 text-[9px] leading-relaxed text-slate-600">
              Selisih magnitudo & kedalaman normal antar jaringan seismik.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <CopyButton
            text={`M ${quake.magnitude.toFixed(1)} - ${quake.place} - ${formatDepth(quake.depth)} - ${formatJakarta(quake.time)}`}
            label="salin ringkasan"
          />
          <CopyButton
            text={`${quake.latitude},${quake.longitude}`}
            label="koordinat"
          />
          {quake.url && (
            <a
              href={quake.url}
              target="_blank"
              rel="noreferrer noopener"
              className="focus-ring ml-auto flex items-center gap-1 rounded-md border border-mint-400/25 bg-mint-400/8 px-2 py-1 text-[10px] font-semibold text-mint-300 transition hover:bg-mint-400/15"
            >
              Buka di {meta.name} <IconExternal className="size-3" />
            </a>
          )}
        </div>

        {!compact && (
          <Link
            href={quakeHref(quake.id)}
            className="focus-ring flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/4 px-3 py-2 text-[11px] font-semibold text-slate-200 transition hover:border-white/20 hover:bg-white/8"
          >
            Lihat halaman detail lengkap <IconArrowUpRight className="size-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  hint,
  mono,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
  mono?: boolean;
}) {
  return (
    <div className="rounded-xl border border-white/8 bg-white/3 p-2.5">
      <div className="flex items-center gap-1 text-[9px] font-semibold tracking-[0.12em] text-slate-500 uppercase">
        {icon}
        {label}
      </div>
      <p className={`mt-1 truncate text-[12px] font-semibold text-slate-100 ${mono ? "font-mono text-[11px]" : ""}`} title={value}>
        {value}
      </p>
      {hint && <p className="mt-0.5 line-clamp-2 text-[9px] leading-snug text-slate-500">{hint}</p>}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="shrink-0 text-slate-500">{k}</span>
      <span className="truncate text-right font-mono text-[10px] text-slate-300">{v}</span>
    </div>
  );
}
