"use client";

import type { RadarResponse } from "@/lib/types";
import { TIER_COLOR, TIER_LABEL, usd } from "@/lib/format";

export function PanelHead({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3">
      <h3 className="text-[13px] font-semibold text-ink">{title}</h3>
      {right}
    </div>
  );
}

export function SignalMix({ data }: { data: RadarResponse | null }) {
  const n = data?.pools.length || 1;
  const tiers = (["BREAKOUT", "HEATING", "WATCH", "COOLING"] as const).map((t) => ({ t, n: data ? data.pools.filter((p) => p.tier === t).length : 0 }));
  return (
    <section className="panel overflow-hidden">
      <PanelHead title="Signal mix" right={<span className="text-[11px] text-faint">{data ? data.pools.length + " pools" : ""}</span>} />
      {!data ? (
        <div className="skeleton m-4 h-20" />
      ) : (
        <>
          <div className="flex h-2 gap-px px-4 pt-4">
            {tiers.map((x) => (
              <div key={x.t} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: (x.n / n) * 100 + "%", background: TIER_COLOR[x.t] }} />
            ))}
          </div>
          <div className="grid grid-cols-2">
            {tiers.map((x, i) => (
              <div key={x.t} className={"px-4 py-3 " + (i % 2 ? "border-l border-line " : "") + (i > 1 ? "border-t border-line" : "")}>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[12px] text-ink-2">
                    <span className="h-2 w-2 rounded-sm" style={{ background: TIER_COLOR[x.t] }} />
                    {TIER_LABEL[x.t]}
                  </span>
                  <span className="num text-[16px] font-semibold text-ink">{x.n}</span>
                </div>
                <div className="num mt-1 text-[10.5px] text-faint">{Math.round((x.n / n) * 100)}% of board</div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export function Venues({ data, onDex }: { data: RadarResponse | null; onDex: (id: string) => void }) {
  const dist = data?.dexDistribution ?? [];
  const maxVol = Math.max(...dist.map((d) => d.volume24h), 1);
  return (
    <section className="panel overflow-hidden">
      <PanelHead title="Venues" right={<span className="text-[11px] text-faint">pools · 24h vol</span>} />
      {!data && <div className="skeleton m-4 h-28" />}
      <table className="w-full text-[12.5px]">
        <tbody>
          {dist.slice(0, 7).map((d) => (
            <tr key={d.dexId} onClick={() => onDex(d.dexId)} className="cursor-pointer border-b border-line/70 last:border-0 hover:bg-hover">
              <td className="py-2.5 pl-4 text-ink-2">{d.dexName}</td>
              <td className="num w-8 py-2.5 text-right text-mute">{d.count}</td>
              <td className="w-[116px] py-2.5 pl-3 pr-4">
                <div className="num text-right text-ink">{usd(d.volume24h)}</div>
                <div className="mt-1 h-[3px] rounded-full bg-track"><div className="ml-auto h-full rounded-full bg-signal" style={{ width: (d.volume24h / maxVol) * 100 + "%" }} /></div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function Method() {
  return (
    <section className="panel px-4 py-3.5 text-[12px] leading-relaxed text-mute">
      <div className="mb-1 text-[13px] font-semibold text-ink">How the score works</div>
      Breakout Score = 32% velocity (24h vol ÷ liquidity, 1h acceleration) · 26% buyer flow · 24% multi-timeframe momentum · 18% liquidity health. Dust pools under $3K liquidity are dampened; fresh pools with real wallets get a discovery bonus.
      <div className="mt-2 text-faint">Breakout Score is computed by Long-Tail Breakout Radar, not a CoinGecko field.</div>
    </section>
  );
}
