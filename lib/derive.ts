import type { RadarPool } from "./types";

export function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = xs.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** 10 equal score buckets (0–10 … 90–100) with the tier colour of each bucket's midpoint. */
export function scoreHistogram(pools: RadarPool[]): { lo: number; n: number; tier: "BREAKOUT" | "HEATING" | "WATCH" | "COOLING" }[] {
  const out = Array.from({ length: 10 }, (_, i) => ({ lo: i * 10, n: 0, tier: (i * 10 + 5 >= 75 ? "BREAKOUT" : i * 10 + 5 >= 55 ? "HEATING" : i * 10 + 5 >= 35 ? "WATCH" : "COOLING") as "BREAKOUT" | "HEATING" | "WATCH" | "COOLING" }));
  for (const p of pools) out[Math.min(9, Math.max(0, Math.floor(p.score / 10)))].n++;
  return out;
}

export function ago(hours: number | null): string {
  if (hours === null) return "—";
  if (hours < 1) return Math.max(1, Math.round(hours * 60)) + " min ago";
  if (hours < 48) return Math.round(hours) + "h ago";
  return Math.round(hours / 24) + "d ago";
}
