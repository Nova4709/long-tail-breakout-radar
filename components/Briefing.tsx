"use client";

import type { RadarPool, RadarResponse } from "@/lib/types";

export interface RefreshDelta {
  at: string;
  newBreakouts: { address: string; symbol: string; score: number }[];
  droppedBreakouts: number;
  biggestJump: { address: string; symbol: string; from: number; to: number } | null;
  biggestDrop: { address: string; symbol: string; from: number; to: number } | null;
  newPools: number;
}

/** Diff two radar snapshots -> "what changed since last refresh". */
export function diffRadar(prev: RadarResponse, next: RadarResponse): RefreshDelta {
  const before = new Map(prev.pools.map((p) => [p.address, p]));
  const after = new Map(next.pools.map((p) => [p.address, p]));
  const newBreakouts = next.pools
    .filter((p) => p.score >= 75 && (before.get(p.address)?.score ?? 0) < 75)
    .map((p) => ({ address: p.address, symbol: p.baseSymbol, score: p.score }));
  const droppedBreakouts = prev.pools.filter((p) => p.score >= 75 && after.has(p.address) && (after.get(p.address)?.score ?? 0) < 75).length;
  let biggestJump: RefreshDelta["biggestJump"] = null;
  let biggestDrop: RefreshDelta["biggestDrop"] = null;
  for (const p of next.pools) {
    const b = before.get(p.address);
    if (!b) continue;
    const d = p.score - b.score;
    if (d > 0.5 && (!biggestJump || d > biggestJump.to - biggestJump.from)) biggestJump = { address: p.address, symbol: p.baseSymbol, from: b.score, to: p.score };
    if (d < -0.5 && (!biggestDrop || d < biggestDrop.to - biggestDrop.from)) biggestDrop = { address: p.address, symbol: p.baseSymbol, from: b.score, to: p.score };
  }
  const newPools = next.pools.filter((p) => !before.has(p.address)).length;
  return { at: next.generatedAt, newBreakouts, droppedBreakouts, biggestJump, biggestDrop, newPools };
}

export function deltaCells(d: RefreshDelta | null): { label: string; value: string; sub: string; tone?: "up" | "down" }[] {
  if (!d) return [];
  return [
    {
      label: "New breakouts",
      value: String(d.newBreakouts.length),
      sub: d.newBreakouts.length ? d.newBreakouts.slice(0, 3).map((b) => "$" + b.symbol).join(", ") + " crossed 75" : "no new pool crossed 75",
      tone: d.newBreakouts.length ? "up" : undefined,
    },
    {
      label: "Largest gain",
      value: d.biggestJump ? "+" + (d.biggestJump.to - d.biggestJump.from).toFixed(1) : "—",
      sub: d.biggestJump ? "$" + d.biggestJump.symbol + " " + d.biggestJump.from.toFixed(0) + " → " + d.biggestJump.to.toFixed(0) : "scores held steady",
      tone: d.biggestJump ? "up" : undefined,
    },
    {
      label: "Largest drop",
      value: d.biggestDrop ? (d.biggestDrop.to - d.biggestDrop.from).toFixed(1) : "—",
      sub: d.biggestDrop ? "$" + d.biggestDrop.symbol + " " + d.biggestDrop.from.toFixed(0) + " → " + d.biggestDrop.to.toFixed(0) : "no notable drop",
      tone: d.biggestDrop ? "down" : undefined,
    },
    {
      label: "Board changes",
      value: String(d.newPools + d.droppedBreakouts),
      sub: d.newPools + " new pool" + (d.newPools === 1 ? "" : "s") + " · " + d.droppedBreakouts + " fell below 75",
    },
  ];
}
