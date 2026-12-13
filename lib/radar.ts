import "server-only";
import { activeSource, onchainGet } from "./gecko";
import { normalizePool } from "./score";
import { buildBriefing } from "./insight";
import type { RadarPool, RadarResponse, RawPoolList } from "./types";

const INCLUDE = "include=base_token,quote_token,dex";

const FEEDS: { key: string; path: string }[] = [
  { key: "trending", path: `/networks/solana/trending_pools?${INCLUDE}&page=1` },
  { key: "trending", path: `/networks/solana/trending_pools?${INCLUDE}&page=2` },
  { key: "new", path: `/networks/solana/new_pools?${INCLUDE}&page=1` },
  { key: "top", path: `/networks/solana/pools?${INCLUDE}&page=1` },
];

export async function buildRadar(): Promise<RadarResponse> {
  const warnings: string[] = [];
  const settled = await Promise.allSettled(FEEDS.map((f) => onchainGet<RawPoolList>(f.path)));

  const byAddr = new Map<string, RadarPool>();
  let allCached = true;
  let source = activeSource();
  settled.forEach((res, i) => {
    const feed = FEEDS[i];
    if (res.status === "rejected") {
      warnings.push(`${feed.key} feed unavailable: ${res.reason instanceof Error ? res.reason.message : "error"}`);
      return;
    }
    if (!res.value.cached) allCached = false;
    source = res.value.source;
    const list = res.value.data;
    for (const raw of list?.data ?? []) {
      try {
        const existing = byAddr.get(raw.attributes.address);
        if (existing) {
          if (!existing.sources.includes(feed.key)) existing.sources.push(feed.key);
          continue;
        }
        byAddr.set(raw.attributes.address, normalizePool(raw, list.included ?? [], feed.key));
      } catch {
        /* skip malformed pool */
      }
    }
  });

  const pools = [...byAddr.values()].sort((a, b) => b.score - a.score);
  if (pools.length === 0 && warnings.length === 0) warnings.push("No pools returned by upstream.");

  const dexMap = new Map<string, { dexId: string; dexName: string; count: number; volume24h: number }>();
  for (const p of pools) {
    const d = dexMap.get(p.dexId) ?? { dexId: p.dexId, dexName: p.dexName, count: 0, volume24h: 0 };
    d.count += 1;
    d.volume24h += p.volume.h24;
    dexMap.set(p.dexId, d);
  }

  const velocityLeader = pools
    .filter((p) => p.liquidityUsd >= 5000)
    .reduce<RadarPool | null>((best, p) => (!best || p.velocity > best.velocity ? p : best), null);

  return {
    generatedAt: new Date().toISOString(),
    source,
    cached: allCached,
    network: "solana",
    summary: {
      poolsScanned: pools.length,
      breakouts: pools.filter((p) => p.tier === "BREAKOUT").length,
      heating: pools.filter((p) => p.tier === "HEATING").length,
      freshPools: pools.filter((p) => p.ageHours !== null && p.ageHours < 48).length,
      topVelocity: velocityLeader
        ? { address: velocityLeader.address, symbol: velocityLeader.baseSymbol, velocity: velocityLeader.velocity }
        : null,
      totalVolume24h: pools.reduce((s, p) => s + p.volume.h24, 0),
      totalLiquidity: pools.reduce((s, p) => s + p.liquidityUsd, 0),
      avgScore: pools.length ? Math.round((pools.reduce((s, p) => s + p.score, 0) / pools.length) * 10) / 10 : 0,
    },
    briefing: buildBriefing(pools),
    dexDistribution: [...dexMap.values()].sort((a, b) => b.count - a.count),
    warnings,
    pools,
  };
}
