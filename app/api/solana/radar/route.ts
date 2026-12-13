import { NextResponse } from "next/server";
import { buildRadar } from "@/lib/radar";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const radar = await buildRadar();
    return NextResponse.json(radar, {
      headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" },
    });
  } catch (err) {
    return NextResponse.json(
      {
        generatedAt: new Date().toISOString(),
        source: "geckoterminal",
        cached: false,
        network: "solana",
        summary: { poolsScanned: 0, breakouts: 0, heating: 0, freshPools: 0, topVelocity: null, totalVolume24h: 0, totalLiquidity: 0, avgScore: 0 },
        briefing: { headline: "Radar temporarily unavailable — retrying shortly.", points: [], leadingDex: null, freshHeating: 0, avgTurnover: 0, strongestBuyer: null },
        dexDistribution: [],
        warnings: ["Radar temporarily unavailable: " + (err instanceof Error ? err.message : "unknown error")],
        pools: [],
      },
      { status: 200 },
    );
  }
}
