"use client";

import type { RadarPool, RadarResponse } from "@/lib/types";
import { TIER_COLOR, usd } from "@/lib/format";
import { Change, TierPill, TokenAvatar } from "./ui";
import Attribution from "./Attribution";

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
  const after = new Set(next.pools.map((p) => p.address));
  const newBreakouts = next.pools
    .filter((p) => p.score >= 75 && (before.get(p.address)?.score ?? 0) < 75)
    .map((p) => ({ address: p.address, symbol: p.baseSymbol, score: p.score }));
  const droppedBreakouts = prev.pools.filter((p) => p.score >= 75 && after.has(p.address) && (next.pools.find((n) => n.address === p.address)?.score ?? 0) < 75).length;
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

function deltaText(d: RefreshDelta): string {
  const parts: string[] = [];
  if (d.newBreakouts.length)
    parts.push(d.newBreakouts.length + " new breakout" + (d.newBreakouts.length > 1 ? "s" : "") + " entered 75+ (" + d.newBreakouts.slice(0, 3).map((b) => "$" + b.symbol).join(", ") + ")");
  if (d.biggestJump) parts.push("biggest score jump: $" + d.biggestJump.symbol + " " + d.biggestJump.from.toFixed(0) + " → " + d.biggestJump.to.toFixed(0));
  if (d.biggestDrop) parts.push("biggest drop: $" + d.biggestDrop.symbol + " " + d.biggestDrop.from.toFixed(0) + " → " + d.biggestDrop.to.toFixed(0));
  if (d.droppedBreakouts) parts.push(d.droppedBreakouts + " fell out of the breakout zone");
  if (d.newPools) parts.push(d.newPools + " pool" + (d.newPools > 1 ? "s" : "") + " newly on the radar");
  return parts.length ? parts.join(" · ") : "No material change — scores and the breakout zone are stable since the last scan.";
}

export default function Briefing(props: {
  data: RadarResponse | null;
  delta: RefreshDelta | null;
  onPick: (p: RadarPool) => void;
}) {
  const { data, delta } = props;
  if (!data) return <div className="skeleton h-[148px] w-full rounded-2xl" />;
  const b = data.briefing;
  const top = data.pools.slice(0, 3);
  const time = new Date(data.generatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return (
    <section className="card relative overflow-hidden p-4 sm:p-5">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/70 to-transparent" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-300">
          <span className="pulse-dot relative inline-block h-2 w-2 rounded-full bg-emerald-500" />
          Live Solana Long-Tail Briefing · {time}
        </div>
        <Attribution />
      </div>
      <p className="mt-2 text-[15px] font-medium leading-snug text-white sm:text-base">{b.headline}</p>
      {b.points.length > 0 && (
        <ul className="mt-2 grid gap-x-6 gap-y-1 text-[13px] text-zinc-400 md:grid-cols-2">
          {b.points.map((pt) => (
            <li key={pt} className="flex gap-2">
              <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-emerald-400/70" />
              <span>{pt}</span>
            </li>
          ))}
        </ul>
      )}
      {delta && (
        <div className="mt-3 rounded-lg border border-cyan-500/20 bg-cyan-500/[0.06] px-3 py-2 text-[12px] text-cyan-100/90">
          <span className="font-mono font-semibold text-cyan-300">What changed since last refresh: </span>
          {deltaText(delta)}
        </div>
      )}
      {top.length > 0 && (
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {top.map((p, i) => (
            <button
              key={p.address}
              onClick={() => props.onPick(p)}
              className="group rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-left transition hover:border-white/20 hover:bg-white/[0.04]"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-[11px] text-zinc-600">#{i + 1}</span>
                <TokenAvatar symbol={p.baseSymbol} url={p.imageUrl} size={26} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-zinc-100">
                    {p.baseSymbol} <span className="font-normal text-zinc-500">/ {p.quoteSymbol}</span>
                  </div>
                  <div className="truncate font-mono text-[10px] text-zinc-500">
                    {p.dexName} · liq {usd(p.liquidityUsd)} · 1h <Change v={p.change.h1} />
                  </div>
                </div>
                <TierPill tier={p.tier} score={p.score} />
              </div>
              <div className="mt-2 line-clamp-2 text-[12px] leading-snug text-zinc-300">
                <span style={{ color: TIER_COLOR[p.tier] }}>▲ </span>
                {p.insight.insightSnippet}
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
