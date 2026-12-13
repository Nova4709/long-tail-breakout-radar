"use client";

import type { RadarPool, RadarResponse } from "@/lib/types";
import { TIER_COLOR } from "@/lib/format";
import { Change, TokenAvatar } from "./ui";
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

function deltaLines(d: RefreshDelta): string[] {
  const parts: string[] = [];
  if (d.newBreakouts.length)
    parts.push(d.newBreakouts.length + " entered the 75+ zone: " + d.newBreakouts.slice(0, 3).map((b) => "$" + b.symbol).join(", "));
  if (d.biggestJump) parts.push("Largest gain $" + d.biggestJump.symbol + " " + d.biggestJump.from.toFixed(0) + " → " + d.biggestJump.to.toFixed(0));
  if (d.biggestDrop) parts.push("Largest drop $" + d.biggestDrop.symbol + " " + d.biggestDrop.from.toFixed(0) + " → " + d.biggestDrop.to.toFixed(0));
  if (d.droppedBreakouts) parts.push(d.droppedBreakouts + " fell below 75");
  if (d.newPools) parts.push(d.newPools + " new pool" + (d.newPools > 1 ? "s" : "") + " on the board");
  return parts.length ? parts : ["No material change since the previous scan."];
}

export default function Briefing(props: { data: RadarResponse | null; delta: RefreshDelta | null; onPick: (p: RadarPool) => void }) {
  const { data, delta } = props;
  if (!data) return <div className="skeleton h-[260px] w-full" />;
  const b = data.briefing;
  const top = data.pools.slice(0, 3);
  const time = new Date(data.generatedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  return (
    <section className="panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <span className="text-[12px] font-semibold text-ink">Desk note</span>
        <span className="num text-[11px] text-faint">{time} UTC</span>
      </div>
      <div className="px-4 pb-4 pt-3">
        <p className="font-serif text-[23px] leading-[1.15] text-ink">{b.headline}</p>
        {b.points.length > 0 && (
          <ul className="mt-3 space-y-1.5 text-[13px] leading-snug text-ink-2">
            {b.points.map((pt) => (
              <li key={pt} className="flex gap-2">
                <span className="mt-[7px] h-px w-2.5 shrink-0 bg-ink-2" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 border-t border-line pt-3">
          <div className="text-[11px] font-semibold text-mute">Since last scan</div>
          {delta ? (
            <ul className="mt-1.5 space-y-1 text-[12.5px] text-ink-2">
              {deltaLines(delta).map((l) => (
                <li key={l} className="num">{l}</li>
              ))}
            </ul>
          ) : (
            <div className="mt-1.5 text-[12.5px] text-faint">Tracking changes — the next scan will be diffed against this one.</div>
          )}
        </div>
        {top.length > 0 && (
          <div className="mt-4 border-t border-line pt-3">
            <div className="text-[11px] font-semibold text-mute">On the front page</div>
            <ol className="mt-1">
              {top.map((p, i) => (
                <li key={p.address}>
                  <button onClick={() => props.onPick(p)} className="flex w-full items-start gap-2.5 py-2 text-left hover:bg-sunk">
                    <span className="num mt-1 w-3 text-[11px] text-faint">{i + 1}</span>
                    <TokenAvatar symbol={p.baseSymbol} url={p.imageUrl} size={22} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[13px] font-semibold text-ink">{p.baseSymbol}</span>
                        <span className="num text-[13px] font-semibold" style={{ color: TIER_COLOR[p.tier] }}>{p.score.toFixed(0)}</span>
                      </span>
                      <span className="mt-0.5 block text-[12px] leading-snug text-mute">{p.insight.insightSnippet} · 1h <Change v={p.change.h1} /></span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}
        <div className="mt-2"><Attribution /></div>
      </div>
    </section>
  );
}
