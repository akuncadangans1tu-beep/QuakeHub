# QuakeHub

**Pantau gempa bumi terbaru dari seluruh dunia dalam satu peta.** QuakeHub mengumpulkan laporan
gempa dari **BMKG**, **USGS**, dan **EMSC**, menormalkan formatnya, menggabungkan laporan yang
merujuk ke kejadian yang sama, lalu menyajikannya lewat peta interaktif, daftar yang bisa
difilter, statistik aktivitas, dan halaman detail tiap kejadian.

## Fitur

- **Peta interaktif (Leaflet)** — penanda gempa berskala magnitudo & warna per kelas, tooltip,
  garis koordinat, tiga jenis basemap (gelap, topografi, satelit), dan auto-fit ke semua gempa.
- **Tiga sumber data aktif** — BMKG (Indonesia), USGS (global), EMSC (global). Format XML BMKG,
  GeoJSON USGS, dan FDSN EMSC dinormalisasi ke satu model data.
- **Dedupe lintas sumber** — kejadian dianggap sama bila selisih waktu ≤ 90 detik dan jarak
  episentrum ≤ 120 km. Laporan BMKG diprioritaskan untuk gempa Indonesia; semua versi sumber
  tetap ditampilkan di halaman detail untuk dibandingkan.
- **Filter lengkap** — magnitudo minimum, kelas kedalaman (dangkal/menengah/dalam), rentang
  waktu, sumber, status tsunami, pencarian teks, dan pengurutan (terbaru, terkuat, terdalam,
  terdekat dari titik acuan).
- **Panel analisis** — aktivitas gempa per jam (24 jam terakhir), distribusi magnitudo, sorotan
  gempa terkuat, dan status kesehatan tiap sumber data.
- **Halaman detail gempa** — magnitudo, kedalaman, koordinat (LU/LS · BT/BB), waktu WIB & UTC,
  peringatan tsunami, tabel perbandingan antar sumber, gempa lain dalam radius 300 km, dan
  tautan ke laporan resmi.
- **Mobile-first** — tab peta/daftar/analisis di layar kecil, panel detail mengikuti pilihan.
- **Mode demo** — jika seluruh API sumber tidak terjangkau, aplikasi menampilkan data contoh
  yang ditandai jelas sehingga UI tetap bisa dijelajahi.

## Teknologi

| Lapisan | Pilihan |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack), React 19 |
| Bahasa | TypeScript (strict) |
| Styling | Tailwind CSS v4 dengan design token di `globals.css` |
| Peta | Leaflet + react-leaflet (dimuat dinamis, hanya di klien) |
| Data klien | SWR dengan refresh 60 detik + revalidate saat tab aktif |
| Font | Inter, Space Grotesk, JetBrains Mono (self-hosted via Fontsource) |

Tidak ada API key. Semua sumber data terbuka.

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:3000
```

Build produksi:

```bash
npm run build
npm start
```

Pemeriksaan tipe:

```bash
npm run typecheck
```

## Struktur proyek

```
src/
├─ app/
│  ├─ page.tsx              # dasbor utama
│  ├─ peta/page.tsx         # peta layar penuh
│  ├─ sumber/page.tsx       # daftar & status sumber data
│  ├─ tentang/page.tsx      # metodologi, skala magnitudo, FAQ
│  ├─ gempa/[id]/page.tsx   # halaman detail gempa
│  └─ api/feed/route.ts     # API agregat (dedupe) dengan cache 45 detik
├─ components/              # peta, daftar, filter, kartu statistik, panel analisis
└─ lib/
   ├─ sources/              # adapter per sumber: bmkg.ts, usgs.ts, emsc.ts
   ├─ feed.ts               # orkestrasi fetch paralel + cache
   ├─ merge.ts              # dedupe lintas sumber
   ├─ geo.ts                # haversine, klasifikasi kedalaman, format waktu/angka
   └─ filters.ts            # filter, agregasi, statistik
```

## Sumber data

| Sumber | Cakupan | Endpoint | Irama publikasi |
| --- | --- | --- | --- |
| **BMKG** | Indonesia (gempa terkini & dirasakan) | `data.bmkg.go.id/DataMKG/TEWS/*.json` | tiap gempa signifikan |
| **USGS** | Global, M1+ | `earthquake.usgs.gov/.../summary/all_day.geojson` | ±1 menit |
| **EMSC** | Global | `seismicportal.eu/fdsnws/event/1/query` | ±1–2 menit |

### Catatan tentang rentang waktu

Feed publik USGS yang dipakai (`all_day`) dan notifikasi BMKG hanya memuat **sekitar 24 jam
terakhir**. Karena itu opsi rentang waktu di UI dibatasi ke 1 jam, 6 jam, 24 jam, dan "semua
yang ada di feed" — bukan filter 7/30 hari yang akan menyesatkan. Untuk arsip lebih panjang,
feed `all_week` / kueri FDSN dengan parameter `start`/`end` bisa ditambahkan.

### Format waktu BMKG

`DateTime` pada feed BMKG dapat berupa ISO dengan offset (`2024-01-09T13:12:23+07:00`) atau
tanpa zona (`2024-01-09 13:12:23`). Parser menambahkan `+07:00` (WIB) pada kasus kedua.

## Menambah sumber baru

1. Buat adapter di `src/lib/sources/<nama>.ts` yang mengembalikan `Quake[]` (lihat `types.ts`).
2. Daftarkan fetcher di `FETCHERS` (`src/lib/feed.ts`) dan tambahkan ID sumber ke
   `ACTIVE_SOURCES` (`src/lib/types.ts`).
3. Isi metadata visual (warna accent, deskripsi, situs) di `SOURCES`.

Prioritas dedupe diatur di `PRIORITY` pada `src/lib/merge.ts`.

## Disclaimer

QuakeHub adalah proyek agregasi data terbuka dan **tidak berafiliasi** dengan BMKG, USGS, EMSC,
atau lembaga lainnya. Data dapat terlambat, tidak lengkap, atau berubah akibat revisi sumber.
Untuk keputusan keselamatan, selalu gunakan informasi resmi.
