import { generateInsight } from "./insight";
import type { Frame, RadarPool, RawIncluded, RawPool, SubScores, Tier, TxnWindow } from "./types";

/*
 * Long-Tail Breakout Score (0-100) — original model built for micro-cap Solana DEX pools.
 *
 *   Velocity (32%)          how hard liquidity is being worked: log-scaled 24h Vol/Liq, plus
 *                           1h volume acceleration vs the 24h hourly average.
 *   Buyer Flow (26%)        share of buyers vs sellers (1h & 6h) weighted by unique-wallet participation.
 *   Momentum (24%)          multi-timeframe price drift (5m/1h/6h/24h) squashed through tanh so
 *                           a single +900% candle can't dominate.
 *   Liquidity Health (18%)  rewards the long-tail sweet spot ($25K-$2M), penalises dust pools and
 *                           extreme FDV/liquidity ratios (thin-float traps).
 *
 * Adjustments: dust pools (<$3K liquidity) are dampened; fresh pools (<48h) with real participation
 * get a small discovery bonus.
 */

const FRAMES: Frame[] = ["m5", "h1", "h6", "h24"];

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const num = (v: string | number | null | undefined): number => {
  if (v === null || v === undefined) return 0;
  const n = typeof v === "number" ? v : parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};
const numOrNull = (v: string | null | undefined): number | null => {
  if (v === null || v === undefined) return null;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
};

export function scorePool(p: {
  liquidityUsd: number;
  fdvUsd: number | null;
  volume: Record<Frame, number>;
  change: Record<Frame, number>;
  txns: Record<Frame, TxnWindow>;
  ageHours: number | null;
}): { scores: SubScores; score: number; tier: Tier; velocity: number; buyRatio1h: number } {
  const liq = Math.max(p.liquidityUsd, 0);
  const velocity = liq > 0 ? p.volume.h24 / liq : 0;

  // --- Velocity
  const ratioScore = clamp(Math.log10(1 + velocity) / Math.log10(1 + 25));
  const hourlyAvg = p.volume.h24 / 24;
  const accel = hourlyAvg > 0 ? p.volume.h1 / hourlyAvg : 0; // 1 = on pace, 3 = 3x faster than average
  const accelScore = clamp(Math.log2(1 + accel) / Math.log2(1 + 4));
  const velocityScore = 100 * (0.7 * ratioScore + 0.3 * accelScore);

  // --- Buyer flow
  const t1 = p.txns.h1;
  const t6 = p.txns.h6;
  const share = (a: number, b: number) => (a + b > 0 ? a / (a + b) : 0.5);
  const buyerShare1h = share(t1.buyers, t1.sellers);
  const buyerShare6h = share(t6.buyers, t6.sellers);
  const buyRatio1h = share(t1.buys, t1.sells);
  const blended = 0.5 * buyerShare1h + 0.25 * buyerShare6h + 0.25 * buyRatio1h;
  const flowSkew = clamp((blended - 0.35) / 0.3); // 35% -> 0, 65% -> 1
  const wallets1h = t1.buyers + t1.sellers;
  const participation = clamp(Math.log10(1 + wallets1h) / Math.log10(1 + 600));
  const buyerFlowScore = 100 * (0.65 * flowSkew + 0.35 * participation);

  // --- Momentum
  const capped = (x: number) => Math.max(-90, Math.min(300, x));
  const drift =
    0.15 * capped(p.change.m5) * 4 + 0.35 * capped(p.change.h1) + 0.3 * capped(p.change.h6) * 0.6 + 0.2 * capped(p.change.h24) * 0.35;
  const momentumScore = 50 + 50 * Math.tanh(drift / 35);

  // --- Liquidity health
  let liqBase: number;
  if (liq <= 0) liqBase = 0;
  else {
    const lg = Math.log10(liq);
    if (lg < 4.4) liqBase = clamp((lg - 3.3) / (4.4 - 3.3)); // $2K .. $25K ramp
    else if (lg <= 6.3) liqBase = 1; // $25K .. $2M sweet spot
    else liqBase = clamp(1 - (lg - 6.3) * 0.25, 0.55, 1); // deep pools are less "long tail"
  }
  const fdvRatio = p.fdvUsd && liq > 0 ? p.fdvUsd / liq : 10;
  const fdvPenalty = fdvRatio > 60 ? clamp((fdvRatio - 60) / 400, 0, 0.45) : 0;
  const liquidityHealthScore = 100 * clamp(liqBase - fdvPenalty);

  let score = 0.32 * velocityScore + 0.26 * buyerFlowScore + 0.24 * momentumScore + 0.18 * liquidityHealthScore;
  if (liq < 3000) score *= 0.6;
  if (p.ageHours !== null && p.ageHours < 48 && wallets1h >= 80) score += 4;
  score = Math.round(clamp(score, 0, 100) * 10) / 10;

  const tier: Tier = score >= 75 ? "BREAKOUT" : score >= 55 ? "HEATING" : score >= 35 ? "WATCH" : "COOLING";
  const r = (n: number) => Math.round(n);
  return {
    scores: { velocity: r(velocityScore), buyerFlow: r(buyerFlowScore), momentum: r(momentumScore), liquidityHealth: r(liquidityHealthScore) },
    score,
    tier,
    velocity,
    buyRatio1h,
  };
}

export function normalizePool(raw: RawPool, included: RawIncluded[] = [], source = "pools"): RadarPool {
  const a = raw.attributes;
  const byId = new Map(included.map((i) => [i.id, i]));
  const baseId = raw.relationships?.base_token?.data?.id;
  const quoteId = raw.relationships?.quote_token?.data?.id;
  const dexId = raw.relationships?.dex?.data?.id ?? "unknown";
  const base = baseId ? byId.get(baseId) : undefined;
  const quote = quoteId ? byId.get(quoteId) : undefined;
  const dex = byId.get(dexId);

  const [nameBase, nameQuote] = (a.name || "").split(" / ");
  const change = {} as Record<Frame, number>;
  const volume = {} as Record<Frame, number>;
  const txns = {} as Record<Frame, TxnWindow>;
  for (const fr of FRAMES) {
    change[fr] = num(a.price_change_percentage?.[fr]);
    volume[fr] = num(a.volume_usd?.[fr]);
    const t = a.transactions?.[fr];
    txns[fr] = { buys: num(t?.buys), sells: num(t?.sells), buyers: num(t?.buyers), sellers: num(t?.sellers) };
  }
  const createdAt = a.pool_created_at ?? null;
  const ageHours = createdAt ? Math.max(0, (Date.now() - Date.parse(createdAt)) / 3_600_000) : null;
  const liquidityUsd = num(a.reserve_in_usd);
  const fdvUsd = numOrNull(a.fdv_usd);
  const s = scorePool({ liquidityUsd, fdvUsd, volume, change, txns, ageHours });

  const pool: Omit<RadarPool, "insight"> = {
    address: a.address,
    name: a.name,
    baseSymbol: base?.attributes.symbol || nameBase || "?",
    baseName: base?.attributes.name || nameBase || "Unknown",
    baseAddress: base?.attributes.address ?? (baseId ? baseId.replace(/^solana_/, "") : null),
    quoteSymbol: quote?.attributes.symbol || nameQuote || "",
    imageUrl: base?.attributes.image_url && base.attributes.image_url !== "missing.png" ? base.attributes.image_url : null,
    dexId,
    dexName: dex?.attributes.name || prettyDex(dexId),
    priceUsd: num(a.base_token_price_usd),
    fdvUsd,
    marketCapUsd: numOrNull(a.market_cap_usd),
    liquidityUsd,
    createdAt,
    ageHours,
    change,
    volume,
    txns,
    ...s,
    sources: [source],
  };
  return { ...pool, insight: generateInsight(pool) };
}

export function prettyDex(id: string): string {
  const map: Record<string, string> = {
    raydium: "Raydium",
    "raydium-clmm": "Raydium CLMM",
    "raydium-cpmm": "Raydium CPMM",
    "raydium-launchlab": "Raydium LaunchLab",
    orca: "Orca",
    meteora: "Meteora",
    "meteora-dlmm": "Meteora DLMM",
    "meteora-damm-v2": "Meteora DAMM v2",
    pumpswap: "PumpSwap",
    "pump-fun": "Pump.fun",
    lifinity: "Lifinity",
    phoenix: "Phoenix",
  };
  return map[id] ?? id.split(/[-_]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}
