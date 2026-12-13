import { NextResponse } from "next/server";
import { onchainGet } from "@/lib/gecko";
import { normalizePool } from "@/lib/score";
import type { RawPoolList, SearchResponse } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") || "").trim().slice(0, 80);
  if (q.length < 2) {
    return NextResponse.json({ query: q, pools: [], warnings: ["Query too short"] } satisfies SearchResponse);
  }
  try {
    const { data } = await onchainGet<RawPoolList>(
      `/search/pools?query=${encodeURIComponent(q)}&network=solana&include=base_token,quote_token,dex&page=1`,
    );
    const pools = (data?.data ?? [])
      .filter((p) => p.id.startsWith("solana_"))
      .map((p) => normalizePool(p, data.included ?? [], "search"))
      .sort((a, b) => b.liquidityUsd - a.liquidityUsd)
      .slice(0, 12);
    return NextResponse.json({ query: q, pools, warnings: [] } satisfies SearchResponse);
  } catch (err) {
    return NextResponse.json({
      query: q,
      pools: [],
      warnings: ["Search unavailable: " + (err instanceof Error ? err.message : "error")],
    } satisfies SearchResponse);
  }
}
