"use client";

import { useMemo, useState } from "react";
import type { RadarPool } from "@/lib/types";
import { age, compact, price, pricePath, usd } from "@/lib/format";
import { AGE_BUCKETS, applyFilters, type AgeF, type Filters, type LiqF, type SortK, type TierF } from "@/lib/filters";
import { Change, FlowBar, ScoreCell, Sparkline, Star, TokenAvatar } from "./ui";

function Select<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  return (
    <label className="relative flex shrink-0 items-center">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className={"h-8 appearance-none rounded-lg border bg-surface pl-2.5 pr-7 text-[12px] outline-none transition hover:border-ink " + (value === "all" ? "border-line text-ink-2" : "border-ink text-ink")}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
      <svg className="pointer-events-none absolute right-2 h-3 w-3 text-mute" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="m6 9 6 6 6-6" /></svg>
    </label>
  );
}

const COLS: { k: SortK | null; label: string; cls: string }[] = [
  { k: null, label: "", cls: "w-8 pl-4" },
  { k: null, label: "#", cls: "w-8 text-left" },
  { k: "age", label: "Pool", cls: "text-left" },
  { k: "price", label: "Price", cls: "text-right" },
  { k: "m5", label: "5m", cls: "text-right" },
  { k: "h1", label: "1h", cls: "text-right" },
  { k: "h24", label: "24h", cls: "text-right" },
  { k: null, label: "24h path", cls: "text-center" },
  { k: "volume", label: "Volume", cls: "text-right" },
  { k: "liquidity", label: "Liquidity", cls: "text-right" },
  { k: "velocity", label: "Vol/Liq", cls: "text-right" },
  { k: "buys", label: "1h buys", cls: "text-left pl-4" },
  { k: "score", label: "Score", cls: "text-right pr-4" },
];

export default function Scanner(props: {
  pools: RadarPool[];
  loading: boolean;
  filters: Filters;
  setFilters: (f: Filters) => void;
  watch: Set<string>;
  toggleWatch: (addr: string) => void;
  highlight: string | null;
  lockWatch?: boolean;
  onHover: (a: string | null) => void;
  onPick: (p: RadarPool) => void;
}) {
  const { filters: f, setFilters } = props;
  const [limit, setLimit] = useState(30);
  const set = (patch: Partial<Filters>) => setFilters({ ...f, ...patch });

  const dexes = useMemo(() => {
    const m = new Map<string, { name: string; n: number }>();
    props.pools.forEach((p) => m.set(p.dexId, { name: p.dexName, n: (m.get(p.dexId)?.n ?? 0) + 1 }));
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n);
  }, [props.pools]);

  const rows = useMemo(() => applyFilters(props.pools, f, props.watch), [props.pools, f, props.watch]);
  const sortBy = (k: SortK) => set({ sort: k, dir: f.sort === k && f.dir === "desc" ? "asc" : "desc" });
  const tiers: [TierF, string][] = [["all", "All"], ["breakout", "Breakout"], ["heating", "Heating"], ["watch", "Watch"]];
  const activeFilters = f.dex !== "all" || f.liq !== "all" || f.age !== "all" || f.tier !== "all" || f.watchOnly;

  return (
    <div>
      {/* controls */}
      <div className="flex flex-col gap-2 border-b border-line px-3 py-2.5 sm:px-4">
        <div className="flex items-center gap-2">
          <div className="flex shrink-0 rounded-lg border border-line bg-sunk p-[2px]">
            {tiers.map(([k, l]) => (
              <button
                key={k}
                onClick={() => set({ tier: k })}
                className={"rounded-md px-2 py-1 text-[12px] transition sm:px-2.5 " + (f.tier === k ? "bg-ink text-on-ink" : "text-ink-2 hover:text-ink")}
              >
                {l}
              </button>
            ))}
          </div>
          <span className="num ml-auto shrink-0 text-[11px] text-mute">{rows.length} pools</span>
        </div>
        <div className="no-scrollbar -mx-3 flex items-center gap-1.5 overflow-x-auto px-3 sm:mx-0 sm:px-0">
          <Select label="DEX" value={f.dex} onChange={(v) => set({ dex: v })} options={[["all", "All DEXes"], ...dexes.map(([id, d]) => [id, d.name + " (" + d.n + ")"] as [string, string])]} />
          <Select<LiqF> label="Liquidity" value={f.liq} onChange={(v) => set({ liq: v })} options={[["all", "Any liquidity"], ["micro", "Micro < $100K"], ["mid", "Mid $100K–1M"], ["deep", "Deep $1M+"]]} />
          <Select<AgeF> label="Pool age" value={f.age} onChange={(v) => set({ age: v })} options={[["all", "Any age"], ...AGE_BUCKETS.map((b) => [b.k, "Age " + b.label] as [AgeF, string])]} />
          {!props.lockWatch && <button
            onClick={() => set({ watchOnly: !f.watchOnly })}
            className={"flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] transition " + (f.watchOnly ? "border-ink bg-ink text-on-ink" : "border-line bg-surface text-ink-2 hover:border-ink")}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill={f.watchOnly ? "var(--signal)" : "none"} stroke={f.watchOnly ? "var(--signal)" : "currentColor"} strokeWidth="2.2"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" /></svg>
            Watchlist <span className="num opacity-70">{props.watch.size}</span>
          </button>}
          <div className="min-[1180px]:hidden">
            <Select<SortK> label="Sort" value={f.sort} onChange={(v) => set({ sort: v, dir: "desc" })} options={[["score", "Sort: Score"], ["h1", "Sort: 1h %"], ["h24", "Sort: 24h %"], ["volume", "Sort: Volume"], ["liquidity", "Sort: Liquidity"], ["velocity", "Sort: Vol/Liq"], ["age", "Sort: Newest"]]} />
          </div>
          {activeFilters && (
            <button onClick={() => setFilters({ ...f, tier: "all", dex: "all", liq: "all", age: "all", watchOnly: false })} className="h-8 shrink-0 px-1.5 text-[12px] text-mute underline underline-offset-2 hover:text-ink">
              Reset
            </button>
          )}
        </div>
      </div>

      {/* desktop table */}
      <div className="hidden min-[1180px]:block">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-line bg-sunk text-[11px] text-mute">
              {COLS.map((c, i) => (
                <th key={i} className={"px-2 py-2 font-medium " + c.cls}>
                  {c.k ? (
                    <button onClick={() => sortBy(c.k!)} className={"inline-flex items-center gap-0.5 hover:text-ink " + (f.sort === c.k ? "text-ink" : "")}>
                      {c.label}
                      <span className="w-2 text-[9px]">{f.sort === c.k ? (f.dir === "desc" ? "▼" : "▲") : ""}</span>
                    </button>
                  ) : (
                    c.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {props.loading &&
              Array.from({ length: 10 }).map((_, i) => (
                <tr key={i} className="border-b border-line/70"><td colSpan={13} className="px-4 py-2.5"><div className="skeleton h-7 w-full" /></td></tr>
              ))}
            {!props.loading && rows.length === 0 && (
              <tr><td colSpan={13} className="px-4 py-12 text-center text-[13px] text-mute">{f.watchOnly ? "Your watchlist is empty — star pools to track them here." : "No pools match these filters right now."}</td></tr>
            )}
            {rows.slice(0, limit).map((p, i) => {
              const hl = props.highlight === p.address;
              const w = props.watch.has(p.address);
              return (
                <tr
                  key={p.address}
                  onMouseEnter={() => props.onHover(p.address)}
                  onMouseLeave={() => props.onHover(null)}
                  onClick={() => props.onPick(p)}
                  title={p.insight.insightHeadline}
                  className={"cursor-pointer border-b border-line/70 transition " + (hl ? "bg-hover" : "hover:bg-hover")}
                >
                  <td className="py-2 pl-4 pr-1"><Star on={w} label={w ? "Remove from watchlist" : "Add to watchlist"} onClick={(e) => { e.stopPropagation(); props.toggleWatch(p.address); }} /></td>
                  <td className="num px-2 text-[12px] text-faint">{i + 1}</td>
                  <td className="px-2 py-2">
                    <div className="flex items-center gap-2.5">
                      <TokenAvatar symbol={p.baseSymbol} url={p.imageUrl} size={26} />
                      <div className="min-w-0">
                        <div className="max-w-[170px] truncate font-semibold text-ink xl:max-w-[220px]">
                          {p.baseSymbol} <span className="font-normal text-faint">/ {p.quoteSymbol}</span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-mute">
                          <span>{p.dexName}</span>
                          <span className="text-line-strong">·</span>
                          <span className={"num " + (p.ageHours !== null && p.ageHours < 48 ? "font-medium text-signal" : "")}>{age(p.ageHours)}</span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="num px-2 text-right text-ink">{price(p.priceUsd)}</td>
                  <td className="px-2 text-right text-[12.5px]"><Change v={p.change.m5} /></td>
                  <td className="px-2 text-right text-[12.5px]"><Change v={p.change.h1} /></td>
                  <td className="px-2 text-right text-[12.5px]"><Change v={p.change.h24} /></td>
                  <td className="px-2"><div className="flex justify-center"><Sparkline values={pricePath(p)} width={76} height={24} /></div></td>
                  <td className="num px-2 text-right text-ink">{usd(p.volume.h24)}</td>
                  <td className="num px-2 text-right text-ink-2">{usd(p.liquidityUsd)}</td>
                  <td className="num px-2 text-right text-ink-2">{p.velocity.toFixed(1)}×</td>
                  <td className="py-2 pl-4 pr-2">
                    <div className="w-[88px]">
                      <FlowBar buys={p.txns.h1.buys} sells={p.txns.h1.sells} />
                      <div className="num mt-1 flex justify-between text-[10.5px] text-mute">
                        <span>{Math.round(p.buyRatio1h * 100)}%</span>
                        <span>{compact(p.txns.h1.buys + p.txns.h1.sells)} tx</span>
                      </div>
                    </div>
                  </td>
                  <td className="py-2 pl-2 pr-4"><ScoreCell score={p.score} tier={p.tier} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* mobile list */}
      <ul className="min-[1180px]:hidden">
        {props.loading && Array.from({ length: 8 }).map((_, i) => <li key={i} className="border-b border-line/70 px-3 py-3"><div className="skeleton h-10 w-full" /></li>)}
        {!props.loading && rows.length === 0 && (
          <li className="px-4 py-10 text-center text-[13px] text-mute">{f.watchOnly ? "Your watchlist is empty — star pools to track them here." : "No pools match these filters right now."}</li>
        )}
        {rows.slice(0, limit).map((p, i) => {
          const w = props.watch.has(p.address);
          return (
            <li key={p.address} onClick={() => props.onPick(p)} className="cursor-pointer border-b border-line/70 px-3 py-2.5 active:bg-sunk">
              <div className="flex items-center gap-2">
                <div className="flex w-4 flex-col items-center gap-1">
                  <span className="num text-[10px] text-faint">{i + 1}</span>
                  <Star on={w} label={w ? "Remove from watchlist" : "Add to watchlist"} onClick={(e) => { e.stopPropagation(); props.toggleWatch(p.address); }} />
                </div>
                <TokenAvatar symbol={p.baseSymbol} url={p.imageUrl} size={30} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-semibold text-ink">
                    {p.baseSymbol} <span className="hidden text-[12px] font-normal text-faint min-[430px]:inline">/ {p.quoteSymbol}</span>
                  </div>
                  <div className="truncate text-[11px] text-mute">
                    <span className={"num " + (p.ageHours !== null && p.ageHours < 48 ? "text-signal" : "")}>{age(p.ageHours)}</span> · {p.dexName}
                  </div>
                </div>
                <Sparkline values={pricePath(p)} width={44} height={22} />
                <div className="w-[70px] shrink-0 text-right">
                  <div className="num truncate text-[13px] text-ink">{price(p.priceUsd)}</div>
                  <div className="text-[11.5px]"><Change v={p.change.h24} /></div>
                </div>
                <ScoreCell score={p.score} tier={p.tier} compact />
              </div>
              <div className="num mt-1.5 flex items-center gap-2.5 whitespace-nowrap pl-[62px] text-[11px] text-mute">
                <span>5m <Change v={p.change.m5} /></span>
                <span>1h <Change v={p.change.h1} /></span>
                <span>Vol <span className="text-ink-2">{usd(p.volume.h24)}</span></span>
                <span className="min-w-0 truncate">Liq <span className="text-ink-2">{usd(p.liquidityUsd)}</span></span>
              </div>
            </li>
          );
        })}
      </ul>

      {rows.length > limit && (
        <div className="border-t border-line p-2.5 text-center">
          <button onClick={() => setLimit((l) => l + 30)} className="text-[12px] text-ink-2 underline underline-offset-2 hover:text-ink">
            Show {Math.min(30, rows.length - limit)} more of {rows.length - limit}
          </button>
        </div>
      )}
    </div>
  );
}
