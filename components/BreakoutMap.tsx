"use client";

import { useMemo, useRef, useState } from "react";
import type { RadarPool } from "@/lib/types";
import { TIER_COLOR, age, pct, price, usd } from "@/lib/format";
import { TierPill } from "./ui";
import Attribution from "./Attribution";

const W = 1000;
const H = 400;
const PAD = { l: 52, r: 18, t: 18, b: 40 };

export default function BreakoutMap(props: {
  pools: RadarPool[];
  highlight: string | null;
  onHover: (addr: string | null) => void;
  onPick: (p: RadarPool) => void;
  loading: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ p: RadarPool; x: number; y: number } | null>(null);

  const { pts, ticks } = useMemo(() => {
    const ps = props.pools.filter((p) => p.liquidityUsd > 0);
    const minL = Math.max(1000, Math.min(...ps.map((p) => p.liquidityUsd), 1e4));
    const maxL = Math.max(...ps.map((p) => p.liquidityUsd), 1e6);
    const lo = Math.floor(Math.log10(minL));
    const hi = Math.ceil(Math.log10(maxL));
    const maxV = Math.max(...ps.map((p) => p.volume.h24), 1);
    const x = (l: number) => PAD.l + ((Math.log10(Math.max(l, 10 ** lo)) - lo) / (hi - lo || 1)) * (W - PAD.l - PAD.r);
    const y = (s: number) => PAD.t + (1 - s / 100) * (H - PAD.t - PAD.b);
    const pts = ps
      .map((p) => ({ p, cx: x(p.liquidityUsd), cy: y(p.score), r: 4 + Math.sqrt(p.volume.h24 / maxV) * 20 }))
      .sort((a, b) => b.r - a.r);
    const ticks: { x: number; label: string }[] = [];
    for (let e = lo; e <= hi; e++) ticks.push({ x: x(10 ** e), label: usd(10 ** e) });
    return { pts, ticks, y };
  }, [props.pools]);

  const yOf = (s: number) => PAD.t + (1 - s / 100) * (H - PAD.t - PAD.b);

  const move = (p: RadarPool, e: React.MouseEvent) => {
    const r = wrap.current?.getBoundingClientRect();
    if (!r) return;
    setTip({ p, x: e.clientX - r.left, y: e.clientY - r.top });
    props.onHover(p.address);
  };

  return (
    <section className="card min-w-0 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-white">Breakout Map</div>
          <div className="text-[11px] text-zinc-500">Liquidity (log) × Breakout Score · bubble = 24h volume · click to inspect</div>
          <Attribution className="block" />
        </div>
        <div className="flex flex-wrap gap-3 font-mono text-[10px] text-zinc-500">
          {Object.entries(TIER_COLOR).map(([k, c]) => (
            <span key={k} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: c }} />
              {k}
            </span>
          ))}
        </div>
      </div>
      <div ref={wrap} className="relative" onMouseLeave={() => { setTip(null); props.onHover(null); }}>
        {props.loading ? (
          <div className="skeleton aspect-[5/2] w-full" />
        ) : (
          <div className="overflow-x-auto scrollbar-thin"><svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[640px] select-none" role="img" aria-label="Breakout scatter map">
            {/* tier bands */}
            <rect x={PAD.l} y={yOf(100)} width={W - PAD.l - PAD.r} height={yOf(75) - yOf(100)} fill="#10b981" opacity="0.05" />
            <rect x={PAD.l} y={yOf(75)} width={W - PAD.l - PAD.r} height={yOf(55) - yOf(75)} fill="#f59e0b" opacity="0.035" />
            {[0, 25, 35, 55, 75, 100].map((s) => (
              <g key={s}>
                <line x1={PAD.l} x2={W - PAD.r} y1={yOf(s)} y2={yOf(s)} stroke="rgba(255,255,255,0.06)" strokeDasharray={s === 75 || s === 55 || s === 35 ? "4 4" : undefined} />
                <text x={PAD.l - 8} y={yOf(s) + 3} textAnchor="end" className="fill-zinc-500 font-mono" fontSize="11">{s}</text>
              </g>
            ))}
            <text x={W - PAD.r - 4} y={yOf(75) - 6} textAnchor="end" fontSize="10" className="font-mono" fill="#10b981" opacity="0.8">BREAKOUT ZONE</text>
            {ticks.map((t) => (
              <g key={t.label}>
                <line x1={t.x} x2={t.x} y1={PAD.t} y2={H - PAD.b} stroke="rgba(255,255,255,0.04)" />
                <text x={t.x} y={H - PAD.b + 18} textAnchor="middle" fontSize="11" className="fill-zinc-500 font-mono">{t.label}</text>
              </g>
            ))}
            <text x={(W + PAD.l) / 2} y={H - 4} textAnchor="middle" fontSize="10" className="fill-zinc-600 font-mono">LIQUIDITY USD →</text>
            {pts.map(({ p, cx, cy, r }) => {
              const c = TIER_COLOR[p.tier];
              const hl = props.highlight === p.address;
              return (
                <g key={p.address} className="cursor-pointer" onMouseMove={(e) => move(p, e)} onClick={() => props.onPick(p)}>
                  {hl && <circle cx={cx} cy={cy} r={r + 6} fill="none" stroke={c} strokeOpacity="0.6" />}
                  <circle cx={cx} cy={cy} r={r} fill={c} fillOpacity={hl ? 0.55 : 0.22} stroke={c} strokeOpacity={0.9} strokeWidth={hl ? 2 : 1} />
                  {(p.score >= 75 || r > 16) && (
                    <text x={cx} y={cy - r - 4} textAnchor="middle" fontSize="10" className="pointer-events-none font-mono" fill="#e4e4e7">
                      {p.baseSymbol.slice(0, 10)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg></div>
        )}
        {tip && (
          <div
            className="pointer-events-none absolute z-20 w-60 rounded-xl border border-white/10 bg-[#0b0f15]/95 p-3 text-xs shadow-2xl shadow-black/70 backdrop-blur"
            style={{
              left: Math.min(tip.x + 14, (wrap.current?.clientWidth ?? 600) - 250),
              top: Math.max(tip.y - 10, 0),
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="truncate font-semibold text-white">
                {tip.p.baseSymbol}<span className="text-zinc-500"> / {tip.p.quoteSymbol}</span>
              </div>
              <TierPill tier={tip.p.tier} score={tip.p.score} />
            </div>
            <div className="mt-1 text-[11px] text-zinc-500">{tip.p.dexName} · age {age(tip.p.ageHours)}</div>
            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 font-mono tabular-nums text-[11px]">
              <span className="text-zinc-500">Price</span><span className="text-right text-zinc-200">{price(tip.p.priceUsd)}</span>
              <span className="text-zinc-500">24h</span><span className={"text-right " + (tip.p.change.h24 >= 0 ? "text-emerald-400" : "text-rose-400")}>{pct(tip.p.change.h24)}</span>
              <span className="text-zinc-500">Liquidity</span><span className="text-right text-zinc-200">{usd(tip.p.liquidityUsd)}</span>
              <span className="text-zinc-500">24h Vol</span><span className="text-right text-zinc-200">{usd(tip.p.volume.h24)}</span>
              <span className="text-zinc-500">Velocity</span><span className="text-right text-amber-300">{tip.p.velocity.toFixed(2)}x</span>
              <span className="text-zinc-500">1h Buys</span><span className="text-right text-zinc-200">{Math.round(tip.p.buyRatio1h * 100)}%</span>
            </div>
            <div className="mt-2 border-t border-white/[0.06] pt-2 text-[11px] leading-snug text-zinc-300">{tip.p.insight.insightSnippet}</div>
          </div>
        )}
      </div>
    </section>
  );
}
