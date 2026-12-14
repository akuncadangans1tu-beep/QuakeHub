import type { Metadata } from "next";
import Link from "next/link";
import { href } from "@/lib/config";
import { depthClass, magClass } from "@/lib/geo";
import { IconArrowUpRight, IconPulse } from "@/components/icons";

export const metadata: Metadata = {
  title: "Tentang & metodologi",
  description:
    "Cara QuakeHub mengumpulkan, menggabungkan, dan menyajikan data gempa — termasuk penjelasan magnitudo, kedalaman, dan batas akurasi data.",
};

const MAG_TABLE: { min: number; max: number; contoh: string; efek: string }[] = [
  { min: 1, max: 2, contoh: "M 1,0–1,9", efek: "Mikro, umumnya hanya terekam sensor." },
  { min: 2, max: 3, contoh: "M 2,0–2,9", efek: "Terkadang dirasakan di sekitar episentrum." },
  { min: 3, max: 4, contoh: "M 3,0–3,9", efek: "Dirasakan banyak orang, benda ringan bergetar." },
  { min: 4, max: 5, contoh: "M 4,0–4,9", efek: "Getaran terasa luas, kerusakan ringan mungkin terjadi." },
  { min: 5, max: 6, contoh: "M 5,0–5,9", efek: "Kerusakan ringan–sedang di dekat episentrum." },
  { min: 6, max: 7, contoh: "M 6,0–6,9", efek: "Berpotensi merusak di area pemukiman." },
  { min: 7, max: 10, contoh: "M 7,0+", efek: "Kerusakan luas; dapat memicu tsunami jika di laut." },
];

const FAQ = [
  {
    q: "Apakah data ini real-time?",
    a: "Tetidak sepenuhnya. QuakeHub menyegarkan data setiap 60 detik dan server melakukan cache 45 detik. Gempa baru bisa muncul beberapa menit setelah kejadian, tergantung kecepatan publikasi sumber.",
  },
  {
    q: "Mengapa satu gempa punya angka magnitudo berbeda?",
    a: "Setiap jaringan seismik memakai stasiun, algoritma, dan jenis magnitudo (mb, Mww, Ms, dsb.) yang berbeda. Selisih 0,1–0,4 satuan adalah hal normal. Di halaman detail, semua versi sumber ditampilkan.",
  },
  {
    q: "Apakah situs ini bisa dipakai untuk peringatan dini?",
    a: "Tidak. Untuk peringatan dini resmi, ikuti kanal BMKG, BNPB, atau aplikasi Info BMKG. QuakeHub bersifat informatif dan agregatif, bukan sistem peringatan.",
  },
  {
    q: "Apa arti 'kedalaman' gempa?",
    a: "Kedalaman adalah jarak titik pusat gempa (hiposenter) ke permukaan bumi. Gempa dangkal (< 70 km) biasanya lebih terasa kuat dibanding gempa dalam dengan magnitudo sama.",
  },
  {
    q: "Kenapa ada gempa kecil yang tidak muncul?",
    a: "Sumber seperti BMKG dan feed publik USGS tidak selalu mempublikasikan gempa mikro. QuakeHub hanya menampilkan apa yang dipublikasikan sumber — feed global USGS sendiri sudah memuat gempa M1+.",
  },
];

export default function TentangPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-7 sm:px-6">
      <nav className="text-[10.5px] text-slate-500">
        <Link href={href("/")} className="focus-ring rounded hover:text-mint-300">
          Dasbor
        </Link>{" "}
        / <span className="text-slate-400">Tentang</span>
      </nav>

      <header className="mt-4 max-w-2xl">
        <span className="chip">
          <IconPulse className="size-3 text-mint-300" />
          QuakeHub · v1.0
        </span>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Satu peta untuk semua gempa bumi terbaru
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-slate-400">
          QuakeHub menghimpun laporan gempa dari beberapa lembaga pemantau — BMKG untuk
          Indonesia, USGS dan EMSC untuk skala global — lalu menyajikannya dalam satu tampilan:
          peta interaktif, daftar yang bisa difilter, statistik aktivitas, dan halaman detail
          untuk setiap kejadian.
        </p>
      </header>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          {
            title: "3 sumber aktif",
            body: "BMKG, USGS, dan EMSC diambil paralel, lalu dinormalisasi ke satu format.",
          },
          {
            title: "Dedupe otomatis",
            body: "Kejadian yang sama dari sumber berbeda digabung bila waktu dan lokasi berdekatan.",
          },
          {
            title: "Filter lengkap",
            body: "Magnitudo, kedalaman, rentang waktu, sumber, status tsunami, hingga pencarian teks.",
          },
        ].map((c) => (
          <div key={c.title} className="panel p-4">
            <h2 className="font-display text-[12px] font-bold text-white">{c.title}</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{c.body}</p>
          </div>
        ))}
      </div>

      <section className="panel mt-4 overflow-hidden">
        <div className="border-b border-white/8 p-5 pb-3">
          <h2 className="font-display text-sm font-bold text-white">Skala magnitudo & dampak</h2>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            Panduan umum. Dampak sebenarnya bergantung pada kedalaman, jarak episentrum, kondisi
            tanah, dan kualitas bangunan.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="bg-white/3 text-[9px] tracking-[0.1em] text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2 font-semibold">Kelas</th>
                <th className="px-4 py-2 font-semibold">Magnitudo</th>
                <th className="px-4 py-2 font-semibold">Efek umum</th>
              </tr>
            </thead>
            <tbody>
              {MAG_TABLE.map((r) => {
                const mc = magClass(r.min);
                return (
                  <tr key={r.contoh} className="border-t border-white/6">
                    <td className="px-4 py-2">
                      <span
                        className="inline-flex items-center gap-1.5 font-semibold"
                        style={{ color: mc.color }}
                      >
                        <span className="size-1.5 rounded-full" style={{ background: mc.color }} />
                        {mc.label}
                      </span>
                    </td>
                    <td className="px-4 py-2 font-mono text-slate-300">{r.contoh}</td>
                    <td className="px-4 py-2 text-slate-400">{r.efek}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-4 grid gap-3 sm:grid-cols-3">
        {(["shallow", "intermediate", "deep"] as const).map((k) => {
          const sample = k === "shallow" ? 20 : k === "intermediate" ? 120 : 450;
          const dc = depthClass(sample);
          return (
            <div key={k} className="panel p-4">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full" style={{ background: dc.color }} />
                <h3 className="font-display text-[12px] font-bold text-white">Gempa {dc.label}</h3>
              </div>
              <p className="mt-1 text-[10px] text-slate-500">
                {k === "shallow" ? "< 70 km" : k === "intermediate" ? "70–300 km" : "> 300 km"}
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{dc.description}</p>
            </div>
          );
        })}
      </section>

      <section className="mt-4">
        <h2 className="font-display text-sm font-bold text-white">Pertanyaan umum</h2>
        <div className="mt-2.5 space-y-2">
          {FAQ.map((f) => (
            <details key={f.q} className="panel group p-4 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer items-center justify-between gap-3 text-[12px] font-semibold text-slate-200">
                {f.q}
                <span className="text-slate-500 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 text-[11.5px] leading-relaxed text-slate-400">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="panel mt-4 border-rose-400/15 bg-rose-400/4 p-5">
        <h2 className="font-display text-sm font-bold text-rose-200">Disclaimer</h2>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-400">
          QuakeHub adalah proyek agregasi data terbuka dan tidak berafiliasi dengan BMKG, USGS,
          EMSC, maupun lembaga lainnya. Data dapat terlambat, tidak lengkap, atau berubah karena
          revisi dari sumber. Selalu utamakan informasi resmi untuk keputusan keselamatan.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href="https://www.bmkg.go.id/gempabumi"
            target="_blank"
            rel="noreferrer noopener"
            className="focus-ring flex items-center gap-1 rounded-md border border-white/10 bg-white/4 px-2.5 py-1.5 text-[10.5px] font-medium text-slate-300 transition hover:text-white"
          >
            BMKG gempa <IconArrowUpRight className="size-3" />
          </a>
          <a
            href="https://earthquake.usgs.gov/earthquakes/map/"
            target="_blank"
            rel="noreferrer noopener"
            className="focus-ring flex items-center gap-1 rounded-md border border-white/10 bg-white/4 px-2.5 py-1.5 text-[10.5px] font-medium text-slate-300 transition hover:text-white"
          >
            USGS map <IconArrowUpRight className="size-3" />
          </a>
          <a
            href="https://www.seismicportal.eu/"
            target="_blank"
            rel="noreferrer noopener"
            className="focus-ring flex items-center gap-1 rounded-md border border-white/10 bg-white/4 px-2.5 py-1.5 text-[10.5px] font-medium text-slate-300 transition hover:text-white"
          >
            EMSC <IconArrowUpRight className="size-3" />
          </a>
        </div>
      </section>

      <footer className="mt-6 flex flex-wrap items-center gap-2 border-t border-white/6 pt-4 text-[10px] text-slate-600">
        <span>© {new Date().getFullYear()} QuakeHub — dibangun dengan Next.js, Leaflet, dan Tailwind.</span>
        <Link href={href("/sumber")} className="ml-auto text-slate-500 transition hover:text-mint-300">
          Sumber data →
        </Link>
      </footer>
    </main>
  );
}
