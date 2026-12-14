import { NextResponse } from "next/server";
import { getFeed } from "@/lib/feed";
import { findEvent } from "@/lib/slug";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * JSON satu kejadian.
 * Hanya untuk mode server (Node). Pada build statis (GitHub Pages) folder ini
 * tidak boleh ada karena `output: export` tidak mendukung route dinamis —
 * lihat scripts/build-static-data.mjs yang memindahkannya sementara.
 */
export function generateStaticParams(): { id: string }[] {
  return [];
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const feed = await getFeed();
  const event = findEvent(feed.events, id);

  if (!event) {
    return NextResponse.json(
      { error: "Gempa tidak ditemukan di feed terbaru." },
      { status: 404, headers: { "cache-control": "no-store" } },
    );
  }

  return NextResponse.json(event, {
    headers: { "cache-control": "public, max-age=30, stale-while-revalidate=120" },
  });
}
