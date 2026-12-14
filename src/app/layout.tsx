import type { Metadata, Viewport } from "next";
import { BASE_PATH, SITE_URL } from "@/lib/config";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "QuakeHub — Gempa Bumi Terbaru dari EMSC, BMKG & USGS",
    template: "%s · QuakeHub",
  },
  description:
    "Pantau gempa bumi terbaru dari seluruh dunia dalam satu peta. Data real-time dari EMSC, BMKG, USGS dan sumber lainnya lengkap dengan magnitudo, lokasi, kedalaman, serta detail tiap kejadian.",
  keywords: [
    "gempa",
    "gempa bumi",
    "gempa hari ini",
    "earthquake",
    "EMSC",
    "BMKG",
    "USGS",
    "peta gempa",
    "seismic",
  ],
  applicationName: "QuakeHub",
  openGraph: {
    title: "QuakeHub — Gempa Bumi Terbaru dalam Satu Peta",
    description:
      "Data gempa real-time dari EMSC, BMKG, USGS dan sumber lainnya: magnitudo, lokasi, kedalaman, plus peta interaktif.",
    type: "website",
    locale: "id_ID",
  },
  icons: {
    icon: `${BASE_PATH}/icon.svg`,
    apple: `${BASE_PATH}/icon.svg`,
  },
  manifest: `${BASE_PATH}/manifest.webmanifest`,
};

export const viewport: Viewport = {
  themeColor: "#0a0f14",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className="dark">
      <body className="min-h-dvh bg-ink-950 font-sans text-slate-200 antialiased">
        {children}
      </body>
    </html>
  );
}
