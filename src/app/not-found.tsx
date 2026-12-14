import { href } from "@/lib/config";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-lg place-items-center px-6 text-center">
      <div>
        <p className="font-mono text-[10px] tracking-[0.3em] text-mint-300 uppercase">404</p>
        <h1 className="mt-2 font-display text-2xl font-bold text-white">
          Halaman tidak ditemukan
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Gempa yang Anda cari mungkin sudah keluar dari jendela data terbaru, atau tautannya
          salah.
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
