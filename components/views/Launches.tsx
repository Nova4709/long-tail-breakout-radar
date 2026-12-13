"use client";

import { useMemo, useState } from "react";
import type { RadarPool } from "@/lib/types";
import { age, compact, price, usd } from "@/lib/format";
import { ago } from "@/lib/derive";
import { Change, FlowBar, ScoreCell, Sparkline, Star, TokenAvatar } from "../ui";
import { pricePath } from "@/lib/format";

function Card({ p, onPick, watched, onWatch }: { p: RadarPool; onPick: (p: RadarPool) => void; watched: boolean; onWatch: () => void }) {
  return (
    <div onClick={() => onPick(p)} className="panel cursor-pointer p-4 transition hover:border-line-strong">
      <div className="flex items-start gap-3">
        <TokenAvatar symbol={p.baseSymbol} url={p.imageUrl} size={38} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold text-ink">{p.baseSymbol} <span className="text-[12px] font-normal text-faint">/ {p.quoteSymbol}</span></div>
          <div className="truncate text-[12px] text-mute">{p.dexName}</div>
        </div>
        <Star on={watched} label={watched ? "Remove from watchlist" : "Add to watchlist"} onClick={(e) => { e.stopPropagation(); onWatch(); }} />
      </div>
      <div className="mt-3 flex items-end justify-between">
        <div>
          <div className="text-[11px] text-faint">Launched</div>
          <div className="num text-[20px] font-semibold text-signal">{ago(p.ageHours)}</div>
        </div>
        <ScoreCell score={p.score} tier={p.tier} compact />
      </div>
      <div className="mt-3 flex items-center justify-between">
        <div>
          <div className="num text-[13px] text-ink">{price(p.priceUsd)}</div>
          <div className="text-[11.5px]"><Change v={p.change.h1} /> <span className="text-faint">1h</span></div>
        </div>
        <Sparkline values={pricePath(p)} width={96} height={30} />
      </div>
      <div className="num mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-[11px]">
        <div><div className="text-faint">Liquidity</div><div className="text-ink">{usd(p.liquidityUsd)}</div></div>
        <div><div className="text-faint">24h vol</div><div className="text-ink">{usd(p.volume.h24)}</div></div>
        <div><div className="text-faint">1h wallets</div><div className="text-ink">{compact(p.txns.h1.buyers + p.txns.h1.sellers)}</div></div>
      </div>
      <div className="mt-3">
        <FlowBar buys={p.txns.h1.buys} sells={p.txns.h1.sells} height={4} />
        <div className="num mt-1 flex justify-between text-[10.5px] text-mute"><span>{Math.round(p.buyRatio1h * 100)}% buys</span><span>{compact(p.txns.h1.buys + p.txns.h1.sells)} tx / 1h</span></div>
      </div>
      <p className="mt-3 line-clamp-2 text-[12px] leading-snug text-mute">{p.insight.insightSnippet}</p>
    </div>
  );
}

export default function Launches(props: { pools: RadarPool[]; loading: boolean; watch: Set<string>; toggleWatch: (a: string) => void; onPick: (p: RadarPool) => void }) {
  const [sort, setSort] = useState<"new" | "score">("new");
  const groups = useMemo(() => {
    const fresh = props.pools.filter((p) => p.ageHours !== null && p.ageHours < 48);
    const s = (a: RadarPool, b: RadarPool) => (sort === "new" ? (a.ageHours ?? 0) - (b.ageHours ?? 0) : b.score - a.score);
    return [
      { label: "Under 6 hours", items: fresh.filter((p) => (p.ageHours ?? 0) < 6).sort(s) },
      { label: "6 to 48 hours", items: fresh.filter((p) => (p.ageHours ?? 0) >= 6).sort(s) },
    ];
  }, [props.pools, sort]);
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-mute"><span className="num text-ink">{total}</span> pools launched in the last 48h are on the radar. Age is the pool's creation time on its DEX.</p>
        <div className="flex shrink-0 rounded-lg border border-line bg-sunk p-0.5">
          {([["new", "Newest"], ["score", "Top score"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setSort(k)} className={"rounded-md px-2.5 py-1 text-[12px] " + (sort === k ? "bg-ink text-on-ink" : "text-ink-2 hover:text-ink")}>{l}</button>
          ))}
        </div>
      </div>
      {props.loading && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-[260px] rounded-xl" />)}</div>}
      {!props.loading && groups.map((g) => (
        <section key={g.label}>
          <div className="mb-2.5 flex items-baseline gap-2">
            <h3 className="font-serif text-[22px] leading-none text-ink">{g.label}</h3>
            <span className="num text-[12px] text-faint">{g.items.length}</span>
          </div>
          {g.items.length === 0 ? (
            <div className="panel px-4 py-6 text-center text-[13px] text-mute">Nothing in this window right now.</div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {g.items.map((p) => <Card key={p.address} p={p} onPick={props.onPick} watched={props.watch.has(p.address)} onWatch={() => props.toggleWatch(p.address)} />)}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
