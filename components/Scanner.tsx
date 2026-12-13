"use client";

import { useMemo, useState } from "react";
import type { RadarPool } from "@/lib/types";
import { TIER_COLOR, age, compact, price, usd } from "@/lib/format";
import { Change, FlowBar, TierPill, TokenAvatar } from "./ui";
import Attribution from "./Attribution";

type TierF = "all" | "breakout" | "heating" | "fresh";
type LiqF = "all" | "micro" | "mid" | "deep";
type SortK = "score" | "velocity" | "change" | "volume" | "newest";

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={
        "whitespace-nowrap rounded-md border px-2.5 py-1 text-xs transition " +
        (active ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200" : "border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:text-zinc-200")
      }
    >
      {children}
    </button>
  );
}

export default function Scanner(props: {
  pools: RadarPool[];
  loading: boolean;
  highlight: string | null;
  onHover: (a: string | null) => void;
  onPick: (p: RadarPool) => void;
}) {
  const [tier, setTier] = useState<TierF>("all");
  const [dex, setDex] = useState<string>("all");
  const [liq, setLiq] = useState<LiqF>("all");
  const [sort, setSort] = useState<SortK>("score");
  const [limit, setLimit] = useState(40);

  const dexes = useMemo(() => {
    const m = new Map<string, { name: string; n: number }>();
    props.pools.forEach((p) => m.set(p.dexId, { name: p.dexName, n: (m.get(p.dexId)?.n ?? 0) + 1 }));
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n);
  }, [props.pools]);

  const rows = useMemo(() => {
    let r = props.pools.slice();
    if (tier === "breakout") r = r.filter((p) => p.score >= 75);
    if (tier === "heating") r = r.filter((p) => p.tier === "HEATING");
    if (tier === "fresh") r = r.filter((p) => p.ageHours !== null && p.ageHours < 48);
    if (dex !== "all") r = r.filter((p) => p.dexId === dex);
    if (liq === "micro") r = r.filter((p) => p.liquidityUsd < 100_000);
    if (liq === "mid") r = r.filter((p) => p.liquidityUsd >= 100_000 && p.liquidityUsd < 1_000_000);
    if (liq === "deep") r = r.filter((p) => p.liquidityUsd >= 1_000_000);
    const key: Record<SortK, (p: RadarPool) => number> = {
      score: (p) => p.score,
      velocity: (p) => p.velocity,
      change: (p) => p.change.h24,
      volume: (p) => p.volume.h24,
      newest: (p) => -(p.ageHours ?? 1e9),
    };
    return r.sort((a, b) => key[sort](b) - key[sort](a));
  }, [props.pools, tier, dex, liq, sort]);

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-white/[0.08] p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="text-sm font-semibold text-white">Live Breakout Scanner</div>
            <div className="text-[11px] text-zinc-500">{rows.length} pools match · click a row to open the deep-dive inspector</div>
            <Attribution className="block" />
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-500">
            Sort
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortK)}
              className="rounded-md border border-white/[0.08] bg-[#0d1117] px-2 py-1 text-xs text-zinc-200 outline-none"
            >
              <option value="score">Breakout Score</option>
              <option value="velocity">Vol/Liq Velocity</option>
              <option value="change">24h Change</option>
              <option value="volume">24h Volume</option>
              <option value="newest">Newest</option>
            </select>
          </label>
        </div>
        <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-5">
          <div className="flex gap-1.5 overflow-x-auto scrollbar-thin">
            <span className="self-center pr-1 text-[10px] uppercase tracking-wider text-zinc-600">Signal</span>
            <Pill active={tier === "all"} onClick={() => setTier("all")}>All</Pill>
            <Pill active={tier === "breakout"} onClick={() => setTier("breakout")}>Breakout 75+</Pill>
            <Pill active={tier === "heating"} onClick={() => setTier("heating")}>Heating Up</Pill>
            <Pill active={tier === "fresh"} onClick={() => setTier("fresh")}>Fresh &lt;48h</Pill>
          </div>
          <div className="flex gap-1.5 overflow-x-auto scrollbar-thin">
            <span className="self-center pr-1 text-[10px] uppercase tracking-wider text-zinc-600">DEX</span>
            <Pill active={dex === "all"} onClick={() => setDex("all")}>All</Pill>
            {dexes.map(([id, d]) => (
              <Pill key={id} active={dex === id} onClick={() => setDex(id)}>
                {d.name} <span className="font-mono text-zinc-500">{d.n}</span>
              </Pill>
            ))}
          </div>
          <div className="flex gap-1.5 overflow-x-auto scrollbar-thin">
            <span className="self-center pr-1 text-[10px] uppercase tracking-wider text-zinc-600">Liquidity</span>
            <Pill active={liq === "all"} onClick={() => setLiq("all")}>All</Pill>
            <Pill active={liq === "micro"} onClick={() => setLiq("micro")}>Micro &lt;$100K</Pill>
            <Pill active={liq === "mid"} onClick={() => setLiq("mid")}>Mid $100K–$1M</Pill>
            <Pill active={liq === "deep"} onClick={() => setLiq("deep")}>Deep $1M+</Pill>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full min-w-[980px] text-sm">
          <thead>
            <tr className="border-b border-white/[0.06] text-left text-[10px] uppercase tracking-wider text-zinc-500">
              <th className="px-4 py-2.5 font-medium">#</th>
              <th className="px-2 py-2.5 font-medium">Token / Pool</th>
              <th className="px-2 py-2.5 text-right font-medium">Price · 1h / 24h</th>
              <th className="px-2 py-2.5 font-medium">Breakout Score</th>
              <th className="px-2 py-2.5 text-right font-medium">Vol/Liq</th>
              <th className="px-2 py-2.5 text-right font-medium">24h Vol · Liq</th>
              <th className="px-2 py-2.5 font-medium">1h Buy / Sell Flow</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {props.loading &&
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={i} className="border-b border-white/[0.04]">
                  <td colSpan={8} className="px-4 py-3"><div className="skeleton h-7 w-full" /></td>
                </tr>
              ))}
            {!props.loading && rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-sm text-zinc-500">No pools match these filters right now.</td>
              </tr>
            )}
            {rows.slice(0, limit).map((p, i) => {
              const t1 = p.txns.h1;
              const hl = props.highlight === p.address;
              return (
                <tr
                  key={p.address}
                  onMouseEnter={() => props.onHover(p.address)}
                  onMouseLeave={() => props.onHover(null)}
                  onClick={() => props.onPick(p)}
                  className={"cursor-pointer border-b border-white/[0.04] transition " + (hl ? "bg-white/[0.04]" : "hover:bg-white/[0.025]")}
                >
                  <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-zinc-600">{i + 1}</td>
                  <td className="px-2 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <TokenAvatar symbol={p.baseSymbol} url={p.imageUrl} />
                      <div className="min-w-0">
                        <div className="max-w-[200px] truncate font-medium text-zinc-100">
                          {p.baseSymbol} <span className="font-normal text-zinc-500">/ {p.quoteSymbol}</span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10px]">
                          <span className="rounded border border-white/10 bg-white/[0.03] px-1.5 py-px text-zinc-400">{p.dexName}</span>
                          <span className={"rounded border px-1.5 py-px font-mono " + (p.ageHours !== null && p.ageHours < 48 ? "border-rose-500/30 bg-rose-500/10 text-rose-300" : "border-white/10 text-zinc-500")}>
                            {age(p.ageHours)}
                          </span>
                        </div>
                        <div className="mt-1 max-w-[260px] truncate text-[11px] text-zinc-400" title={p.insight.insightHeadline}>
                          {p.insight.insightSnippet}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 py-2.5 text-right">
                    <div className="font-mono tabular-nums text-zinc-200">{price(p.priceUsd)}</div>
                    <div className="text-[11px]"><Change v={p.change.h1} /> <span className="text-zinc-700">·</span> <Change v={p.change.h24} /></div>
                  </td>
                  <td className="px-2 py-2.5">
                    <div className="flex items-center gap-2">
                      <TierPill tier={p.tier} score={p.score} />
                    </div>
                    <div className="mt-1.5 h-1 w-28 rounded-full bg-white/5">
                      <div className="h-1 rounded-full" style={{ width: p.score + "%", background: TIER_COLOR[p.tier] }} />
                    </div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums text-amber-300">{p.velocity.toFixed(2)}x</td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                    <div className="text-zinc-200">{usd(p.volume.h24)}</div>
                    <div className="text-[11px] text-zinc-500">{usd(p.liquidityUsd)}</div>
                  </td>
                  <td className="px-2 py-2.5">
                    <div className="w-36">
                      <FlowBar buys={t1.buys} sells={t1.sells} />
                      <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums">
                        <span className="text-emerald-400">{compact(t1.buys)} B</span>
                        <span className="text-zinc-500">{Math.round(p.buyRatio1h * 100)}%</span>
                        <span className="text-rose-400">{compact(t1.sells)} S</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      onClick={(e) => { e.stopPropagation(); props.onPick(p); }}
                      className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-cyan-300 transition hover:bg-cyan-500/20"
                    >
                      INSPECT →
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length > limit && (
        <div className="border-t border-white/[0.06] p-3 text-center">
          <button onClick={() => setLimit((l) => l + 40)} className="font-mono text-xs text-zinc-400 hover:text-white">
            Show more ({rows.length - limit} remaining)
          </button>
        </div>
      )}
    </section>
  );
}
