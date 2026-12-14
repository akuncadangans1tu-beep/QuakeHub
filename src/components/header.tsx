"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { href } from "@/lib/config";
import { IconPulse, IconRefresh } from "./icons";
import { ClientDate, TimeAgo } from "./atoms";

export function Header({
  generatedAt,
  isValidating,
  onRefresh,
  isDemo,
  isSnapshot,
  snapshotAt,
}: {
  generatedAt?: string;
  isValidating: boolean;
  onRefresh: () => void;
  isDemo: boolean;
  isSnapshot?: boolean;
  snapshotAt?: string;
}) {
  const pathname = usePathname();
  const navItems = [
    { href: href("/"), label: "Dasbor" },
    { href: href("/peta"), label: "Peta penuh" },
    { href: href("/sumber"), label: "Sumber data" },
    { href: href("/tentang"), label: "Tentang" },
  ];

  return (
    <header className="sticky top-0 z-[900] border-b border-white/8 bg-ink-950/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 sm:px-6">
        <Link href={href("/")} className="focus-ring group flex items-center gap-2.5 rounded-lg">
          <span className="relative grid size-9 place-items-center rounded-xl bg-gradient-to-br from-mint-400/25 to-cyan-400/10 ring-1 ring-mint-400/30">
            <IconPulse className="size-5 text-mint-300 transition group-hover:scale-110" />
            <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-mint-400 shadow-[0_0_8px_2px_rgba(52,211,153,.7)]" />
          </span>
          <span className="leading-tight">
            <span className="block font-display text-[17px] font-bold tracking-tight text-white">
              Quake<span className="text-mint-300">Hub</span>
            </span>
            <span className="block text-[9px] font-medium tracking-[0.22em] text-slate-500 uppercase">
              Seismic monitor
            </span>
          </span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`focus-ring rounded-lg px-2.5 py-1.5 text-xs font-medium transition hover:bg-white/6 hover:text-white ${
                  active ? "bg-white/6 text-white" : "text-slate-400"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/4 px-2.5 py-1 text-[10px] font-medium text-slate-400 sm:flex">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-mint-400 opacity-70" />
              <span className="relative inline-flex size-1.5 rounded-full bg-mint-400" />
            </span>
            LIVE
          </span>

          {generatedAt && (
            <span className="hidden text-[11px] text-slate-500 lg:inline">
              Diperbarui <TimeAgo iso={generatedAt} className="text-slate-400" />
            </span>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={isValidating}
            className="focus-ring flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/4 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-white/20 hover:bg-white/8 hover:text-white disabled:opacity-60"
            title="Muat ulang data"
          >
            <IconRefresh className={`size-3.5 ${isValidating ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Muat ulang</span>
          </button>
        </div>
      </div>

      {isDemo && (
        <div className="border-t border-amber-400/20 bg-amber-400/8 px-4 py-1.5 text-center text-[11px] text-amber-200/90">
          <strong className="font-semibold">Mode demo</strong> — sumber gempa tidak dapat
          dihubungi dari lingkungan ini. Angka di bawah adalah contoh, bukan laporan resmi.
        </div>
      )}
      {!isDemo && isSnapshot && (
        <div className="border-t border-sky-400/20 bg-sky-400/8 px-4 py-1.5 text-center text-[11px] text-sky-200/90">
          <strong className="font-semibold">Data cadangan</strong> — menampilkan snapshot terakhir
          {snapshotAt ? (
            <>
              {" "}
              (<ClientDate iso={snapshotAt} />)
            </>
          ) : null}
          ; data live akan menggantikannya otomatis.
        </div>
      )}
    </header>
  );
}
