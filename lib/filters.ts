import type { RadarPool } from "./types";

export type TierF = "all" | "breakout" | "heating" | "watch";
export type LiqF = "all" | "micro" | "mid" | "deep";
export type AgeF = "all" | "h6" | "h48" | "d14" | "old";
export type SortK = "score" | "price" | "m5" | "h1" | "h24" | "volume" | "liquidity" | "velocity" | "buys" | "age";

export interface Filters {
  tier: TierF;
  dex: string;
  liq: LiqF;
  age: AgeF;
  watchOnly: boolean;
  sort: SortK;
  dir: "desc" | "asc";
}

export const DEFAULT_FILTERS: Filters = { tier: "all", dex: "all", liq: "all", age: "all", watchOnly: false, sort: "score", dir: "desc" };

export const AGE_BUCKETS: { k: Exclude<AgeF, "all">; label: string; test: (h: number | null) => boolean }[] = [
  { k: "h6", label: "< 6h", test: (h) => h !== null && h < 6 },
  { k: "h48", label: "6–48h", test: (h) => h !== null && h >= 6 && h < 48 },
  { k: "d14", label: "2–14d", test: (h) => h !== null && h >= 48 && h < 24 * 14 },
  { k: "old", label: "14d +", test: (h) => h === null || h >= 24 * 14 },
];

const KEY: Record<SortK, (p: RadarPool) => number> = {
  score: (p) => p.score,
  price: (p) => p.priceUsd,
  m5: (p) => p.change.m5,
  h1: (p) => p.change.h1,
  h24: (p) => p.change.h24,
  volume: (p) => p.volume.h24,
  liquidity: (p) => p.liquidityUsd,
  velocity: (p) => p.velocity,
  buys: (p) => p.buyRatio1h,
  age: (p) => -(p.ageHours ?? 1e9),
};

export function applyFilters(pools: RadarPool[], f: Filters, watch: Set<string>): RadarPool[] {
  let r = pools.slice();
  if (f.tier === "breakout") r = r.filter((p) => p.tier === "BREAKOUT");
  if (f.tier === "heating") r = r.filter((p) => p.tier === "HEATING");
  if (f.tier === "watch") r = r.filter((p) => p.tier === "WATCH");
  if (f.dex !== "all") r = r.filter((p) => p.dexId === f.dex);
  if (f.liq === "micro") r = r.filter((p) => p.liquidityUsd < 100_000);
  if (f.liq === "mid") r = r.filter((p) => p.liquidityUsd >= 100_000 && p.liquidityUsd < 1_000_000);
  if (f.liq === "deep") r = r.filter((p) => p.liquidityUsd >= 1_000_000);
  if (f.age !== "all") {
    const b = AGE_BUCKETS.find((x) => x.k === f.age);
    if (b) r = r.filter((p) => b.test(p.ageHours));
  }
  if (f.watchOnly) r = r.filter((p) => watch.has(p.address));
  const k = KEY[f.sort];
  const s = f.dir === "desc" ? -1 : 1;
  return r.sort((a, b) => s * ((k(a) || 0) - (k(b) || 0)));
}
