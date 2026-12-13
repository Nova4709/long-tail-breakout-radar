"use client";

import type { RadarResponse } from "@/lib/types";
import { usd } from "@/lib/format";

const PALETTE = ["#10b981", "#06b6d4", "#f59e0b", "#a78bfa", "#f43f5e", "#60a5fa", "#84cc16", "#e879f9"];

export default function DexMix({ data }: { data: RadarResponse | null }) {
  const dist = data?.dexDistribution ?? [];
  const total = dist.reduce((s, d) => s + d.count, 0) || 1;
  const tiers = data
    ? (["BREAKOUT", "HEATING", "WATCH", "COOLING"] as const).map((t) => ({
        t,
        n: data.pools.filter((p) => p.tier === t).length,
      }))
    : [];
  const tierColor: Record<string, string> = { BREAKOUT: "#10b981", HEATING: "#f59e0b", WATCH: "#06b6d4", COOLING: "#f43f5e" };
  return (
    <aside className="card flex flex-col gap-5 p-4">
      <div>
        <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Signal Distribution</div>
        <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-white/5">
          {tiers.map((x) => (
            <div key={x.t} style={{ width: (x.n / (data?.pools.length || 1)) * 100 + "%", background: tierColor[x.t] }} />
          ))}
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1 font-mono text-[11px]">
          {tiers.map((x) => (
            <div key={x.t} className="text-zinc-500">
              <span style={{ color: tierColor[x.t] }}>{x.n}</span> {x.t.slice(0, 4).toLowerCase()}
            </div>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">DEX Mix on Radar</div>
        {!data && <div className="skeleton mt-3 h-32" />}
        <ul className="mt-3 space-y-2.5">
          {dist.slice(0, 8).map((d, i) => (
            <li key={d.dexId}>
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-zinc-300">
                  <span className="h-2 w-2 rounded-sm" style={{ background: PALETTE[i % PALETTE.length] }} />
                  {d.dexName}
                </span>
                <span className="font-mono tabular-nums text-zinc-500">
                  {d.count} · {usd(d.volume24h)}
                </span>
              </div>
              <div className="mt-1 h-1 rounded-full bg-white/5">
                <div className="h-1 rounded-full" style={{ width: (d.count / total) * 100 + "%", background: PALETTE[i % PALETTE.length] }} />
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-[11px] leading-relaxed text-zinc-600">
        Score = 32% Velocity · 26% Buyer Flow · 24% Momentum · 18% Liquidity Health. Dust pools (&lt;$3K liq) are
        dampened; fresh pools with real wallets get a discovery bonus.
      </p>
    </aside>
  );
}
