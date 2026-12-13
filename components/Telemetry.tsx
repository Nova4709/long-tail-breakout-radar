"use client";

import type { RadarResponse } from "@/lib/types";
import { usd } from "@/lib/format";
import { median } from "@/lib/derive";

export default function Telemetry({ data }: { data: RadarResponse | null }) {
  const s = data?.summary;
  const med = data ? median(data.pools.map((p) => p.score)) : 0;
  const stats: { label: string; value: string | null; sub: string; accent?: boolean }[] = [
    { label: "Pools scanned", value: s ? String(s.poolsScanned) : null, sub: s ? s.freshPools + " launched in the last 48h" : "" },
    { label: "Active breakouts", value: s ? String(s.breakouts) : null, sub: s ? s.heating + " more heating up" : "", accent: true },
    { label: "24h DEX volume", value: s ? usd(s.totalVolume24h) : null, sub: s ? usd(s.totalLiquidity) + " in liquidity" : "" },
    { label: "Median score", value: s ? med.toFixed(0) : null, sub: s ? "mean " + s.avgScore.toFixed(0) + " · scale 0–100" : "" },
  ];
  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {stats.map((x) => (
        <div key={x.label} className="panel min-w-0 px-4 py-3.5">
          <div className="truncate text-[12px] text-mute">{x.label}</div>
          {x.value === null ? (
            <div className="skeleton mt-2 h-8 w-20" />
          ) : (
            <div className={"num mt-1 truncate text-[28px] font-semibold leading-tight " + (x.accent ? "text-signal" : "text-ink")}>{x.value}</div>
          )}
          <div className="mt-0.5 truncate text-[11.5px] text-faint">{x.sub}</div>
        </div>
      ))}
    </section>
  );
}
