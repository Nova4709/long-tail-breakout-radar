"use client";

import { useState } from "react";
import type { Candle } from "@/lib/types";
import { price, usd } from "@/lib/format";

const W = 600;
const H = 200;
const P = { l: 6, r: 6, t: 12, b: 22 };

export default function PriceChart({ candles, loading }: { candles: Candle[]; loading: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  if (loading) return <div className="skeleton h-[200px] w-full" />;
  if (candles.length < 2)
    return <div className="flex h-[200px] items-center justify-center text-xs text-zinc-500">Not enough candle history yet for this pool.</div>;

  const lo = Math.min(...candles.map((c) => c.l));
  const hi = Math.max(...candles.map((c) => c.h));
  const maxV = Math.max(...candles.map((c) => c.v), 1);
  const span = hi - lo || hi || 1;
  const x = (i: number) => P.l + (i / (candles.length - 1)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - (v - lo) / span) * (H - P.t - P.b - 30);
  const up = candles[candles.length - 1].c >= candles[0].o;
  const color = up ? "#10b981" : "#f43f5e";
  const line = candles.map((c, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(c.c).toFixed(1)}`).join(" ");
  const area = `${line} L${x(candles.length - 1)},${H - P.b - 30} L${x(0)},${H - P.b - 30} Z`;
  const bw = ((W - P.l - P.r) / candles.length) * 0.6;
  const h = hover !== null ? candles[hover] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const rel = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((rel - P.l) / (W - P.l - P.r)) * (candles.length - 1));
          setHover(Math.max(0, Math.min(candles.length - 1, i)));
        }}
      >
        <defs>
          <linearGradient id="pc-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.35" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={P.l} x2={W - P.r} y1={P.t + f * (H - P.t - P.b - 30)} y2={P.t + f * (H - P.t - P.b - 30)} stroke="rgba(255,255,255,0.05)" />
        ))}
        {candles.map((c, i) => (
          <rect
            key={c.t}
            x={x(i) - bw / 2}
            y={H - P.b - (c.v / maxV) * 26}
            width={bw}
            height={(c.v / maxV) * 26}
            fill={c.c >= c.o ? "#10b981" : "#f43f5e"}
            opacity={hover === i ? 0.8 : 0.35}
          />
        ))}
        <path d={area} fill="url(#pc-fill)" />
        <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} stroke="rgba(255,255,255,0.25)" strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(candles[hover].c)} r="4" fill={color} stroke="#07090d" strokeWidth="2" />
          </g>
        )}
        <text x={P.l} y={H - 6} fontSize="10" className="fill-zinc-600 font-mono">
          {new Date(candles[0].t * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </text>
        <text x={W - P.r} y={H - 6} textAnchor="end" fontSize="10" className="fill-zinc-600 font-mono">
          now
        </text>
      </svg>
      <div className="pointer-events-none absolute left-2 top-1 font-mono text-[11px] tabular-nums text-zinc-400">
        {h ? (
          <>
            {new Date(h.t * 1000).toLocaleString([], { hour: "2-digit", minute: "2-digit", month: "short", day: "numeric" })} · O {price(h.o)} · H {price(h.h)} · L {price(h.l)} · C{" "}
            <span className="text-zinc-100">{price(h.c)}</span> · V {usd(h.v)}
          </>
        ) : (
          <>
            24h range {price(lo)} – {price(hi)}
          </>
        )}
      </div>
    </div>
  );
}
