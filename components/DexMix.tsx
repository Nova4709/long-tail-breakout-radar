"use client";

import type { RadarResponse } from "@/lib/types";
import { TIER_COLOR, TIER_LABEL, usd } from "@/lib/format";

export default function DexMix({ data, onDex }: { data: RadarResponse | null; onDex: (id: string) => void }) {
  const dist = data?.dexDistribution ?? [];
  const n = data?.pools.length || 1;
  const tiers = (["BREAKOUT", "HEATING", "WATCH", "COOLING"] as const).map((t) => ({ t, n: data ? data.pools.filter((p) => p.tier === t).length : 0 }));
  const maxVol = Math.max(...dist.map((d) => d.volume24h), 1);
  return (
    <>
      <section className="panel">
        <div className="border-b border-line px-4 py-2.5 text-[12px] font-semibold text-ink">Signal mix</div>
        {!data ? (
          <div className="skeleton m-4 h-20" />
        ) : (
          <div className="grid grid-cols-2">
            {tiers.map((x, i) => (
              <div key={x.t} className={"px-4 py-3 " + (i % 2 ? "border-l border-line " : "") + (i > 1 ? "border-t border-line" : "")}>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[12px] text-ink-2">
                    <span className="h-2 w-2" style={{ background: TIER_COLOR[x.t] }} />
                    {TIER_LABEL[x.t]}
                  </span>
                  <span className="num text-[16px] font-semibold text-ink">{x.n}</span>
                </div>
                <div className="mt-2 h-[3px] bg-[#ece9e1]">
                  <div className="h-full" style={{ width: (x.n / n) * 100 + "%", background: TIER_COLOR[x.t] }} />
                </div>
                <div className="num mt-1 text-[10.5px] text-faint">{Math.round((x.n / n) * 100)}% of board</div>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="panel">
        <div className="flex items-baseline justify-between border-b border-line px-4 py-2.5">
          <span className="text-[12px] font-semibold text-ink">Venues</span>
          <span className="text-[11px] text-faint">pools · 24h vol</span>
        </div>
        {!data && <div className="skeleton m-4 h-28" />}
        <table className="w-full text-[12.5px]">
          <tbody>
            {dist.slice(0, 7).map((d) => (
              <tr key={d.dexId} onClick={() => onDex(d.dexId)} className="cursor-pointer border-b border-line/70 last:border-0 hover:bg-sunk">
                <td className="py-2 pl-4 text-ink-2">{d.dexName}</td>
                <td className="num w-8 py-2 text-right text-mute">{d.count}</td>
                <td className="w-[110px] py-2 pl-3 pr-4">
                  <div className="num text-right text-ink">{usd(d.volume24h)}</div>
                  <div className="mt-1 h-[2px] bg-[#ece9e1]"><div className="ml-auto h-full bg-ink" style={{ width: (d.volume24h / maxVol) * 100 + "%" }} /></div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="panel px-4 py-3 text-[12px] leading-relaxed text-mute">
        <div className="mb-1 text-[12px] font-semibold text-ink">Method</div>
        Breakout Score = 32% velocity (24h vol ÷ liquidity, 1h acceleration) · 26% buyer flow · 24% multi-timeframe momentum · 18% liquidity health. Dust pools under $3K liquidity are dampened; fresh pools with real wallets get a discovery bonus.
        <div className="mt-1.5 text-faint">Breakout Score is computed by Long-Tail Breakout Radar, not a CoinGecko field.</div>
      </section>
    </>
  );
}
