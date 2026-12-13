"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RadarPool, RadarResponse } from "@/lib/types";
import TopBar from "./TopBar";
import Telemetry from "./Telemetry";
import BreakoutMap from "./BreakoutMap";
import Scanner from "./Scanner";
import Inspector from "./Inspector";
import DexMix from "./DexMix";
import Briefing, { diffRadar, type RefreshDelta } from "./Briefing";
import Attribution from "./Attribution";

const REFRESH_S = 60;

export default function Radar() {
  const [data, setData] = useState<RadarResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(REFRESH_S);
  const [selected, setSelected] = useState<RadarPool | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [delta, setDelta] = useState<RefreshDelta | null>(null);
  const busy = useRef(false);
  const last = useRef<RadarResponse | null>(null);

  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    try {
      const res = await fetch("/api/solana/radar", { cache: "no-store" });
      const json = (await res.json()) as RadarResponse;
      if (json.pools.length === 0 && json.warnings.length) setError(json.warnings[0]);
      else setError(null);
      if (json.pools.length > 0) {
        if (last.current && last.current.pools.length) setDelta(diffRadar(last.current, json));
        last.current = json;
      }
      setData((prev) => (json.pools.length === 0 && prev && prev.pools.length ? prev : json));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      busy.current = false;
      setLoading(false);
      setCountdown(REFRESH_S);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          if (document.visibilityState === "visible") load();
          return REFRESH_S;
        }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [load]);

  const pools = useMemo(() => data?.pools ?? [], [data]);

  return (
    <div className="min-h-screen">
      <TopBar
        loading={loading}
        countdown={countdown}
        updatedAt={data?.generatedAt ?? null}
        source={data?.source ?? null}
        onRefresh={load}
        onPick={setSelected}
      />
      <main className="mx-auto max-w-[1440px] space-y-5 px-3 pb-16 pt-5 sm:px-6">
        <section className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
              Solana&apos;s long tail, scored live.
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-zinc-400">
              Every trending, freshly launched and top Solana DEX pool is ranked 0–100 on volume velocity, buyer
              flow, multi-timeframe momentum and liquidity health — so micro-cap breakouts surface before the
              timeline catches on.
            </p>
          </div>
          {data && (
            <div className="font-mono text-[11px] text-zinc-500">
              avg score <span className="text-zinc-300">{data.summary.avgScore}</span> · {data.dexDistribution.length} DEXes
            </div>
          )}
        </section>

        {error && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-200">
            {error} — showing the latest available data. The radar retries automatically.
          </div>
        )}

        <Briefing data={data} delta={delta} onPick={setSelected} />

        <Telemetry data={data} onPick={(addr) => setSelected(pools.find((p) => p.address === addr) ?? null)} />

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <BreakoutMap pools={pools} highlight={highlight} onHover={setHighlight} onPick={setSelected} loading={!data} />
          <DexMix data={data} />
        </div>

        <Scanner pools={pools} loading={!data} highlight={highlight} onHover={setHighlight} onPick={setSelected} />

        <footer className="space-y-1.5 pt-6 text-center font-mono text-[11px] text-zinc-600">
          <div>
            <Attribution />
          </div>
          <div>
            Long-Tail Breakout Radar is an independent project built for the Long Tail Hackathon and is not affiliated
            with or endorsed by CoinGecko. Breakout Score is computed by Long-Tail Breakout Radar, not a CoinGecko field.
          </div>
          <div>Data refreshes every 60s · Not financial advice — micro-caps are extremely risky.</div>
        </footer>
      </main>
      {selected && <Inspector pool={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
