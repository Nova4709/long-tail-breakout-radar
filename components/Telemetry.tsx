"use client";

import type { RadarResponse } from "@/lib/types";
import { usd } from "@/lib/format";

export default function Telemetry({ data, onPick }: { data: RadarResponse | null; onPick: (addr: string) => void }) {
  const s = data?.summary;
  const cards = [
    {
      label: "Pools Scanned",
      value: s ? String(s.poolsScanned) : null,
      sub: s ? `${usd(s.totalVolume24h)} 24h vol · ${usd(s.totalLiquidity)} liq` : "",
      color: "#06b6d4",
    },
    {
      label: "Active Breakouts (75+)",
      value: s ? String(s.breakouts) : null,
      sub: s ? `${s.heating} more heating up (55–74)` : "",
      color: "#10b981",
    },
    {
      label: "Highest Volume Velocity",
      value: s?.topVelocity ? s.topVelocity.velocity.toFixed(1) + "x" : s ? "—" : null,
      sub: s?.topVelocity ? `${s.topVelocity.symbol} · 24h Vol / Liquidity` : "Vol / Liq ratio",
      color: "#f59e0b",
      onClick: s?.topVelocity ? () => onPick(s.topVelocity!.address) : undefined,
    },
    {
      label: "Fresh Pools (<48h)",
      value: s ? String(s.freshPools) : null,
      sub: s && s.poolsScanned ? `${Math.round((s.freshPools / s.poolsScanned) * 100)}% of the radar is brand new` : "",
      color: "#f43f5e",
    },
  ];
  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((c) => (
        <button
          key={c.label}
          onClick={c.onClick}
          disabled={!c.onClick}
          className="card group relative overflow-hidden p-4 text-left transition enabled:hover:border-white/20"
        >
          <div className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${c.color}, transparent)` }} />
          <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">{c.label}</div>
          {c.value === null ? (
            <div className="skeleton mt-2 h-8 w-20" />
          ) : (
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums sm:text-3xl" style={{ color: c.color }}>
              {c.value}
            </div>
          )}
          <div className="mt-1 truncate text-[11px] text-zinc-500">{c.sub}</div>
        </button>
      ))}
    </section>
  );
}
