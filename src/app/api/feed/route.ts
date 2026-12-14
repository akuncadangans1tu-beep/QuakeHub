import { NextResponse } from "next/server";
import { getFeed } from "@/lib/feed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getFeed();
    return NextResponse.json(data, {
      headers: {
        "cache-control": "public, max-age=15, stale-while-revalidate=45",
        "x-quakehub-build": data.generatedAt,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memuat data gempa";
    return NextResponse.json(
      { error: message, events: [], meta: [] },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  }
}
