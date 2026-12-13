import { NextResponse } from "next/server";
import { onchainGet } from "@/lib/gecko";
import { normalizePool } from "@/lib/score";
import { fetchTokenInfo } from "@/lib/token";
import type { Candle, PoolDetailResponse, RawOhlcv, RawPoolSingle } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function GET(_req: Request, ctx: { params: Promise<{ address: string }> }) {
  const { address } = await ctx.params;
  if (!ADDR.test(address)) {
    return NextResponse.json({ error: "Invalid Solana pool address" }, { status: 400 });
  }
  const warnings: string[] = [];
  const [detail, ohlcv] = await Promise.allSettled([
    onchainGet<RawPoolSingle>(`/networks/solana/pools/${address}?include=base_token,quote_token,dex`),
    onchainGet<RawOhlcv>(`/networks/solana/pools/${address}/ohlcv/hour?aggregate=1&limit=24&currency=usd`),
  ]);

  let pool: PoolDetailResponse["pool"] = null;
  if (detail.status === "fulfilled" && detail.value.data?.data) {
    pool = normalizePool(detail.value.data.data, detail.value.data.included ?? [], "detail");
  } else {
    warnings.push("Pool details unavailable");
  }

  let candles: Candle[] = [];
  if (ohlcv.status === "fulfilled") {
    const list = ohlcv.value.data?.data?.attributes?.ohlcv_list ?? [];
    candles = list
      .map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v }))
      .filter((k) => Number.isFinite(k.c))
      .sort((a, b) => a.t - b.t);
  } else {
    warnings.push("OHLCV candles unavailable");
  }

  let token: PoolDetailResponse["token"] = null;
  if (pool?.baseAddress && ADDR.test(pool.baseAddress)) {
    try {
      const t = await fetchTokenInfo(pool.baseAddress, pool);
      token = t.token;
      warnings.push(...t.warnings);
    } catch {
      warnings.push("Token safety info unavailable");
    }
  }

  const body: PoolDetailResponse = { generatedAt: new Date().toISOString(), pool, candles, token, warnings };
  return NextResponse.json(body, {
    status: pool || candles.length ? 200 : 502,
    headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" },
  });
}
