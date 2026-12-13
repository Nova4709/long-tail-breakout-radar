"use client";

import { useEffect, useRef, useState } from "react";
import type { Candle } from "@/lib/types";
import { price, usd } from "@/lib/format";

const UPC = "var(--up)";
const DNC = "var(--down)";

export default function PriceChart({ candles, loading }: { candles: Candle[]; loading: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(560);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(280, el.clientWidth)));
    ro.observe(el);
    setW(Math.max(280, el.clientWidth));
    return () => ro.disconnect();
  }, [loading, candles.length]);

  if (loading) return <div className="skeleton h-[230px] w-full" />;
  if (candles.length < 2) return <div className="flex h-[200px] items-center justify-center text-[12px] text-mute">Not enough candle history yet for this pool.</div>;

  const H = 230;
  const P = { l: 4, r: 64, t: 22, b: 20 };
  const VOL_H = 34;
  const lo = Math.min(...candles.map((c) => c.l));
  const hi = Math.max(...candles.map((c) => c.h));
  const maxV = Math.max(...candles.map((c) => c.v), 1);
  const span = hi - lo || hi || 1;
  const plotH = H - P.t - P.b - VOL_H - 6;
  const step = (W - P.l - P.r) / candles.length;
  const x = (i: number) => P.l + step * (i + 0.5);
  const y = (v: number) => P.t + (1 - (v - lo) / span) * plotH;
  const bw = Math.max(1.5, step * 0.62);
  const h = hover !== null ? candles[hover] : null;
  const last = candles[candles.length - 1];
  const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => lo + f * span);

  return (
    <div ref={wrap} className="relative w-full">
      <svg
        width={W}
        height={H}
        className="block"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const i = Math.floor((e.clientX - r.left - P.l) / step);
          setHover(Math.max(0, Math.min(candles.length - 1, i)));
        }}
      >
        {grid.map((g) => (
          <g key={g}>
            <line x1={P.l} x2={W - P.r} y1={y(g)} y2={y(g)} className="stroke-grid" />
            {Math.abs(y(g) - y(last.c)) > 14 && <text x={W - P.r + 6} y={y(g) + 3.5} fontSize="10" className="num fill-mute">{price(g)}</text>}
          </g>
        ))}
        {candles.map((c, i) => {
          const col = c.c >= c.o ? UPC : DNC;
          const top = y(Math.max(c.o, c.c));
          const bot = y(Math.min(c.o, c.c));
          return (
            <g key={c.t} opacity={hover === null || hover === i ? 1 : 0.55}>
              <line x1={x(i)} x2={x(i)} y1={y(c.h)} y2={y(c.l)} stroke={col} strokeWidth="1" />
              <rect x={x(i) - bw / 2} y={top} width={bw} height={Math.max(1, bot - top)} fill={col} />
              <rect x={x(i) - bw / 2} y={H - P.b - (c.v / maxV) * VOL_H} width={bw} height={(c.v / maxV) * VOL_H} fill={col} opacity="0.3" />
            </g>
          );
        })}
        <line x1={P.l} x2={W - P.r} y1={y(last.c)} y2={y(last.c)} className="stroke-ink" strokeOpacity="0.5" strokeDasharray="2 3" />
        <rect x={W - P.r + 2} y={y(last.c) - 8} width={P.r - 4} height={16} rx="2" className="fill-ink" />
        <text x={W - P.r + 6} y={y(last.c) + 3.5} fontSize="10" className="num fill-on-ink">{price(last.c)}</text>
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} className="stroke-ink" strokeOpacity="0.35" strokeDasharray="2 3" />}
        <text x={P.l} y={H - 5} fontSize="10" className="num fill-mute">
          {new Date(candles[0].t * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
        </text>
        <text x={W - P.r} y={H - 5} textAnchor="end" fontSize="10" className="fill-mute">now</text>
      </svg>
      <div className="num pointer-events-none absolute left-1 top-0 truncate text-[11px] text-mute" style={{ maxWidth: W - 70 }}>
        {h ? (
          <>
            {new Date(h.t * 1000).toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" })} O {price(h.o)} H {price(h.h)} L {price(h.l)} C <span className="text-ink">{price(h.c)}</span> V {usd(h.v)}
          </>
        ) : (
          <>Hourly candles · 24h range {price(lo)} – {price(hi)}</>
        )}
      </div>
    </div>
  );
}
