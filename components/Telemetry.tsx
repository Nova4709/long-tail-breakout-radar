"use client";

import type { RadarResponse } from "@/lib/types";
import { usd } from "@/lib/format";

function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = xs.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export default function Telemetry({ data }: { data: RadarResponse | null }) {
  const s = data?.summary;
  const med = data ? median(data.pools.map((p) => p.score)) : 0;
  const stats: { label: string; short: string; value: string | null; sub: string; accent?: string }[] = [
    { label: "Pools scanned", short: "Pools", value: s ? String(s.poolsScanned) : null, sub: s ? s.freshPools + " launched < 48h" : "" },
    { label: "Active breakouts", short: "Breakouts", value: s ? String(s.breakouts) : null, sub: s ? s.heating + " heating" : "", accent: "#e4572e" },
    { label: "24h DEX volume", short: "24h volume", value: s ? usd(s.totalVolume24h) : null, sub: s ? usd(s.totalLiquidity) + " liquidity" : "" },
    { label: "Median score", short: "Median score", value: s ? med.toFixed(0) : null, sub: s ? "mean " + s.avgScore.toFixed(0) + " / 100" : "" },
  ];
  return (
    <section className="grid grid-cols-4 border-y border-line bg-white sm:rounded-[6px] sm:border">
      {stats.map((x, i) => (
        <div key={x.label} className={"min-w-0 px-2.5 py-2.5 sm:px-5 sm:py-3.5 " + (i ? "border-l border-line" : "")}>
          <div className="truncate text-[10.5px] text-mute sm:text-[12px]"><span className="sm:hidden">{x.short}</span><span className="hidden sm:inline">{x.label}</span></div>
          {x.value === null ? (
            <div className="skeleton mt-1.5 h-6 w-14" />
          ) : (
            <div className="num mt-0.5 truncate text-[17px] font-semibold leading-tight sm:text-[26px]" style={{ color: x.accent ?? "#15171c" }}>
              {x.value}
            </div>
          )}
          <div className="mt-0.5 hidden truncate text-[11px] text-faint sm:block">{x.sub}</div>
        </div>
      ))}
    </section>
  );
}
