"use client";

import { useState } from "react";
import { TIER_COLOR, TIER_LABEL, UP, DOWN } from "@/lib/format";
import type { Tier } from "@/lib/types";

export function TierTag({ tier }: { tier: Tier }) {
  const c = TIER_COLOR[tier];
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: c }}>
      <span className="inline-block h-1.5 w-1.5" style={{ background: c }} />
      {TIER_LABEL[tier]}
    </span>
  );
}

/** Score cell: big tabular number + slim bar + tier tag. */
export function ScoreCell({ score, tier, compact = false }: { score: number; tier: Tier; compact?: boolean }) {
  const c = TIER_COLOR[tier];
  if (compact)
    return (
      <div className="flex w-[46px] shrink-0 flex-col items-end">
        <span className="num text-[17px] font-semibold leading-none" style={{ color: tier === "COOLING" ? "#5d626b" : c }}>{score.toFixed(0)}</span>
        <span className="mt-1 h-[3px] w-full bg-[#ece9e1]">
          <span className="block h-full" style={{ width: score + "%", background: c }} />
        </span>
      </div>
    );
  return (
    <div className="flex items-center justify-end gap-2.5">
      <div className="w-[64px]">
        <div className="h-[4px] w-full bg-[#ece9e1]">
          <div className="h-full" style={{ width: score + "%", background: c }} />
        </div>
        <div className="mt-1"><TierTag tier={tier} /></div>
      </div>
      <span className="num w-[30px] text-right text-[17px] font-semibold" style={{ color: tier === "COOLING" ? "#5d626b" : c }}>{score.toFixed(0)}</span>
    </div>
  );
}

export function Change({ v, className = "" }: { v: number; className?: string }) {
  const color = v > 0 ? "text-up" : v < 0 ? "text-down" : "text-mute";
  const sign = v > 0 ? "+" : "";
  const txt = !Number.isFinite(v) ? "—" : Math.abs(v) >= 1000 ? sign + (v / 1000).toFixed(1) + "K%" : sign + v.toFixed(1) + "%";
  return <span className={"num " + color + " " + className}>{txt}</span>;
}

export function FlowBar({ buys, sells, height = 4 }: { buys: number; sells: number; height?: number }) {
  const total = buys + sells;
  const b = total ? (buys / total) * 100 : 50;
  return (
    <div className="flex w-full gap-px overflow-hidden" style={{ height }}>
      <div style={{ width: b + "%", background: UP }} />
      <div style={{ width: 100 - b + "%", background: DOWN, opacity: 0.85 }} />
    </div>
  );
}

export function Sparkline({ values, width = 84, height = 26 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return <span style={{ width, height }} className="inline-block" />;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || hi || 1;
  const pts = values.map((v, i) => [2 + (i / (values.length - 1)) * (width - 4), 3 + (1 - (v - lo) / span) * (height - 6)]);
  const up = values[values.length - 1] >= values[0];
  const c = up ? UP : DOWN;
  const d = pts.map(([x, y], i) => (i ? "L" : "M") + x.toFixed(1) + "," + y.toFixed(1)).join(" ");
  const base = 3 + (1 - (values[0] - lo) / span) * (height - 6);
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block shrink-0" aria-hidden>
      <line x1="2" x2={width - 2} y1={base} y2={base} stroke="#d8d3c8" strokeDasharray="2 2" />
      <path d={d} fill="none" stroke={c} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="2" fill={c} />
    </svg>
  );
}

const MONO_BG = ["#1f2a44", "#3b2f2a", "#24403a", "#41304a", "#2d3a4d", "#4a3a22", "#203a4a", "#3d2b33"];

export function TokenAvatar({ symbol, url, size = 28 }: { symbol: string; url: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  if (url && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        onError={() => setBroken(true)}
        className="shrink-0 rounded-full border border-line bg-sunk object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  let h = 0;
  for (const ch of symbol) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: MONO_BG[h % MONO_BG.length], fontSize: Math.max(9, size * 0.36) }}
      aria-hidden
    >
      {symbol.replace(/[^a-z0-9]/gi, "").slice(0, 2).toUpperCase() || "?"}
    </div>
  );
}

export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden className="shrink-0">
      <rect width="28" height="28" rx="5" fill="#15171c" />
      <rect x="5" y="8" width="3" height="13" fill="#f4f2ec" />
      <rect x="10" y="13" width="3" height="8" fill="#f4f2ec" opacity="0.8" />
      <rect x="15" y="16" width="3" height="5" fill="#f4f2ec" opacity="0.6" />
      <rect x="20" y="5" width="3" height="16" fill="#e4572e" />
    </svg>
  );
}

export function Star({ on, onClick, label }: { on: boolean; onClick: (e: React.MouseEvent) => void; label: string }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} aria-pressed={on} className="-m-1 p-1 text-faint transition hover:text-ink">
      <svg width="14" height="14" viewBox="0 0 24 24" fill={on ? "#e4572e" : "none"} stroke={on ? "#e4572e" : "currentColor"} strokeWidth="2" strokeLinejoin="round">
        <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
      </svg>
    </button>
  );
}
