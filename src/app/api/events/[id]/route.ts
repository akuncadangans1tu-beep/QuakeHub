import { NextResponse } from "next/server";
import { getFeed } from "@/lib/feed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const decoded = decodeURIComponent(id);
  const feed = await getFeed();
  const event = feed.events.find((e) => e.id === decoded);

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
