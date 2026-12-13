"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { RadarPool } from "@/lib/types";
import { TIER_COLOR, TIER_LABEL, age, pct, price, usd } from "@/lib/format";

export default function BreakoutMap(props: {
  pools: RadarPool[];
  highlight: string | null;
  onHover: (addr: string | null) => void;
  onPick: (p: RadarPool) => void;
  loading: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(900);
  const [hover, setHover] = useState<RadarPool | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(300, el.clientWidth)));
    ro.observe(el);
    setW(Math.max(300, el.clientWidth));
    return () => ro.disconnect();
  }, [props.loading]);

  const H = Math.round(Math.min(440, Math.max(300, W * 0.52)));
  const PAD = { l: 36, r: 12, t: 14, b: 34 };

  const geo = useMemo(() => {
    const ps = props.pools.filter((p) => p.liquidityUsd > 0);
    const minL = Math.max(1000, Math.min(...ps.map((p) => p.liquidityUsd), 1e4));
    const maxL = Math.max(...ps.map((p) => p.liquidityUsd), 1e6);
    const lo = Math.floor(Math.log10(minL));
    const hi = Math.ceil(Math.log10(maxL));
    const maxV = Math.max(...ps.map((p) => p.volume.h24), 1);
    const x = (l: number) => PAD.l + ((Math.log10(Math.max(l, 10 ** lo)) - lo) / (hi - lo || 1)) * (W - PAD.l - PAD.r);
    const y = (s: number) => PAD.t + (1 - s / 100) * (H - PAD.t - PAD.b);
    const pts = ps.map((p) => ({ p, cx: x(p.liquidityUsd), cy: y(p.score), r: 2.5 + Math.sqrt(p.volume.h24 / maxV) * 5 })).sort((a, b) => a.p.score - b.p.score);
    const ticks: { x: number; label: string }[] = [];
    const tl = (e: number) => (e >= 9 ? "$" + 10 ** (e - 9) + "B" : e >= 6 ? "$" + 10 ** (e - 6) + "M" : e >= 3 ? "$" + 10 ** (e - 3) + "K" : "$" + 10 ** e);
    for (let e = lo; e <= hi; e++) ticks.push({ x: x(10 ** e), label: tl(e) });
    // labels: top 4 by score, greedy collision avoidance
    const placed: { x: number; y: number; w: number }[] = [];
    const labels: { x: number; y: number; t: string; anchor: "start" | "end" }[] = [];
    for (const pt of pts.slice().sort((a, b) => b.p.score - a.p.score).slice(0, 6)) {
      if (labels.length >= 4) break;
      const t = pt.p.baseSymbol.slice(0, 9);
      const w = t.length * 6.4 + 4;
      const right = pt.cx + 8 + w < W - PAD.r;
      const lx = right ? pt.cx + 7 : pt.cx - 7;
      const ly = pt.cy + 3.5;
      const x0 = right ? lx : lx - w;
      if (placed.some((b) => Math.abs(b.y - ly) < 12 && x0 < b.x + b.w && x0 + w > b.x)) continue;
      placed.push({ x: x0, y: ly, w });
      labels.push({ x: lx, y: ly, t, anchor: right ? "start" : "end" });
    }
    return { pts, ticks, y, labels };
  }, [props.pools, W, H, PAD.l, PAD.r, PAD.t, PAD.b]);

  const hp = hover ?? (props.highlight ? props.pools.find((p) => p.address === props.highlight) ?? null : null);
  const hpPt = hp ? geo.pts.find((x) => x.p.address === hp.address) : null;

  return (
    <div className="p-3 sm:p-4">
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="font-serif text-[20px] leading-tight text-ink">Liquidity vs. score</div>
          <div className="text-[12px] text-mute">Each dot is a pool · x = liquidity (log) · y = Breakout Score · size = 24h volume</div>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink-2">
          {Object.entries(TIER_COLOR).map(([k, c]) => (
            <span key={k} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: c }} />{TIER_LABEL[k]}</span>
          ))}
        </div>
      </div>
      <div ref={wrap} className="relative w-full" onMouseLeave={() => { setHover(null); props.onHover(null); }}>
        {props.loading ? (
          <div className="skeleton h-[320px] w-full" />
        ) : (
          <svg width={W} height={H} className="block select-none" role="img" aria-label="Liquidity versus Breakout Score plot">
            <rect x={PAD.l} y={PAD.t} width={W - PAD.l - PAD.r} height={geo.y(75) - PAD.t} className="fill-signal" opacity="0.07" />
            {[0, 25, 50, 75, 100].map((s) => (
              <g key={s}>
                <line x1={PAD.l} x2={W - PAD.r} y1={geo.y(s)} y2={geo.y(s)} className={s === 75 ? "stroke-signal" : "stroke-grid"} strokeOpacity={s === 75 ? 0.6 : 1} strokeDasharray={s === 75 ? "3 3" : undefined} />
                <text x={PAD.l - 6} y={geo.y(s) + 3.5} textAnchor="end" fontSize="10.5" className="num fill-mute">{s}</text>
              </g>
            ))}
            <text x={W - PAD.r - 2} y={geo.y(75) - 5} textAnchor="end" fontSize="10.5" className="fill-signal">Breakout zone 75+</text>
            {geo.ticks.map((t, ti) => (
              <g key={t.label}>
                <line x1={t.x} x2={t.x} y1={PAD.t} y2={H - PAD.b} className="stroke-grid" />
                <line x1={t.x} x2={t.x} y1={H - PAD.b} y2={H - PAD.b + 4} className="stroke-line-strong" />
                <text x={t.x} y={H - PAD.b + 16} textAnchor={ti === geo.ticks.length - 1 ? "end" : "middle"} fontSize="10.5" className="num fill-mute">{t.label}</text>
              </g>
            ))}
            <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} className="stroke-line-strong" />
            <text x={W - PAD.r} y={H - 3} textAnchor="end" fontSize="10.5" className="fill-mute">Liquidity (USD, log)</text>
            {hpPt && (
              <g pointerEvents="none">
                <line x1={hpPt.cx} x2={hpPt.cx} y1={PAD.t} y2={H - PAD.b} className="stroke-ink" strokeOpacity="0.35" strokeDasharray="2 3" />
                <line x1={PAD.l} x2={W - PAD.r} y1={hpPt.cy} y2={hpPt.cy} className="stroke-ink" strokeOpacity="0.35" strokeDasharray="2 3" />
              </g>
            )}
            {geo.pts.map(({ p, cx, cy, r }) => {
              const c = TIER_COLOR[p.tier];
              const on = hp?.address === p.address;
              return (
                <circle
                  key={p.address}
                  cx={cx}
                  cy={cy}
                  r={on ? r + 2 : r}
                  fill={c}
                  fillOpacity={on ? 1 : 0.78}
                  stroke={on ? "var(--ink)" : "var(--surface)"}
                  strokeWidth={on ? 1.5 : 1}
                  className="cursor-pointer"
                  onMouseEnter={() => { setHover(p); props.onHover(p.address); }}
                  onClick={() => props.onPick(p)}
                />
              );
            })}
            {geo.labels.map((l) => (
              <text key={l.t + l.x} x={l.x} y={l.y} textAnchor={l.anchor} fontSize="11" fontWeight="600" fill="var(--ink)" pointerEvents="none" stroke="var(--surface)" strokeWidth="3" paintOrder="stroke">{l.t}</text>
            ))}
          </svg>
        )}
        {hp && hpPt && (
          <div
            className="pointer-events-none absolute z-20 w-[210px] rounded-lg border border-line bg-surface p-2.5 text-[12px] shadow-[var(--shadow-pop)]"
            style={{ left: Math.min(Math.max(hpPt.cx + 12, 0), W - 216), top: Math.max(0, Math.min(hpPt.cy - 20, H - 150)) }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate font-semibold text-ink">{hp.baseSymbol} <span className="font-normal text-faint">/ {hp.quoteSymbol}</span></span>
              <span className="num font-semibold" style={{ color: TIER_COLOR[hp.tier] }}>{hp.score.toFixed(0)}</span>
            </div>
            <div className="text-[11px] text-mute">{hp.dexName} · age {age(hp.ageHours)}</div>
            <div className="num mt-1.5 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px]">
              <span className="text-mute">Price</span><span className="text-right text-ink">{price(hp.priceUsd)}</span>
              <span className="text-mute">24h</span><span className={"text-right " + (hp.change.h24 >= 0 ? "text-up" : "text-down")}>{pct(hp.change.h24)}</span>
              <span className="text-mute">Liquidity</span><span className="text-right text-ink">{usd(hp.liquidityUsd)}</span>
              <span className="text-mute">24h vol</span><span className="text-right text-ink">{usd(hp.volume.h24)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
