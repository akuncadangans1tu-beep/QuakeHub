import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadFeedSafe } from "@/lib/load";
import { IS_STATIC_BUILD } from "@/lib/config";
import QuakeView from "@/components/quake-view";
import { findEvent, eventSlug } from "@/lib/slug";
import {
  bearingToCompass,
  depthClass,
  formatCoord,
  formatDepth,
  formatJakarta,
  formatUTC,
  haversineKm,
  magClass,
  relativeTime,
  tsunamiLabel,
} from "@/lib/geo";
import { HOME } from "@/lib/filters";
import { SOURCES } from "@/lib/types";
import { MiniStat } from "@/components/stat-cards";
import {
  IconArrowUpRight,
  IconDepth,
  IconExternal,
  IconGlobe,
  IconMapPin,
  IconPulse,
  IconWave,
} from "@/components/icons";

// Statis saat `output: export` (GitHub Pages); dinamis di mode server.
// Build statis menulis nilai ini lewat scripts/set-segment-mode.mjs.
export const dynamic = "force-dynamic";

/**
 * Semua kejadian dari snapshot dibangun saat build. Di mode server tidak ada
 * daftar yang perlu di-prerender (halaman tetap dinamis).
 */
export async function generateStaticParams(): Promise<{ id: string }[]> {
  if (!IS_STATIC_BUILD) return [];
  const { feed } = await loadFeedSafe();
  return feed.events.map((q) => ({ id: eventSlug(q.id) }));
}

type Params = { id: string };

function decodeId(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { id } = await params;
  const { feed } = await loadFeedSafe();
  const quake = findEvent(feed.events, decodeId(id));
  if (!quake) return { title: "Gempa tidak ditemukan" };
  const title = `M ${quake.magnitude.toFixed(1)} — ${quake.place}`;
  return {
    title,
    description: `Gempa M ${quake.magnitude.toFixed(1)} di ${quake.place}, kedalaman ${formatDepth(
      quake.depth,
    )}, ${formatJakarta(quake.time)}. Sumber: ${SOURCES[quake.source].fullName}.`,
    openGraph: { title },
  };
}

export default async function QuakeDetailPage({ params }: { params: Promise<Params> }) {
  const { id } = await params;
  const decoded = decodeId(id);
  const { feed, demo } = await loadFeedSafe();
  const quake = findEvent(feed.events, decoded);

  // Mode statis: halaman placeholder ini dihidrasi di klien dengan data live
  // (atau snapshot) sehingga gempa baru tetap bisa dibuka lewat tautan langsung.
  const placeholder = IS_STATIC_BUILD;
  if (!quake && !placeholder) notFound();

  return (
    <QuakeView
      initialId={quake?.id ?? decoded}
      initialFeed={feed}
      initialDemo={demo}
      allowHydration={placeholder}
    />
  );
}
