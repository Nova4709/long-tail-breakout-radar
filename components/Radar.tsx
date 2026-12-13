"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RadarPool, RadarResponse } from "@/lib/types";
import { DEFAULT_FILTERS, type Filters } from "@/lib/filters";
import TopBar, { BuilderAvatar } from "./TopBar";
import Telemetry from "./Telemetry";
import BreakoutMap from "./BreakoutMap";
import Scanner from "./Scanner";
import Heatmap from "./Heatmap";
import Inspector from "./Inspector";
import DexMix from "./DexMix";
import Briefing, { diffRadar, type RefreshDelta } from "./Briefing";
import Attribution from "./Attribution";

const REFRESH_S = 60;
const WATCH_KEY = "ltbr.watchlist.v1";
type Tab = "board" | "heat" | "map";

export default function Radar() {
  const [data, setData] = useState<RadarResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(REFRESH_S);
  const [selected, setSelected] = useState<RadarPool | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [delta, setDelta] = useState<RefreshDelta | null>(null);
  const [tab, setTab] = useState<Tab>("board");
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [watch, setWatch] = useState<Set<string>>(new Set());
  const busy = useRef(false);
  const last = useRef<RadarResponse | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(WATCH_KEY);
      if (raw) setWatch(new Set(JSON.parse(raw) as string[]));
    } catch {
      /* ignore */
    }
  }, []);

  const toggleWatch = useCallback((addr: string) => {
    setWatch((prev) => {
      const next = new Set(prev);
      if (next.has(addr)) next.delete(addr);
      else next.add(addr);
      try {
        localStorage.setItem(WATCH_KEY, JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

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
  const toBoard = (patch: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setTab("board");
    boardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const tabs: { k: Tab; label: string; hint: string }[] = [
    { k: "board", label: "Leaderboard", hint: pools.length ? String(pools.length) : "" },
    { k: "heat", label: "Heatmap", hint: "" },
    { k: "map", label: "Map", hint: "" },
  ];

  return (
    <div className="min-h-screen">
      <TopBar loading={loading} countdown={countdown} updatedAt={data?.generatedAt ?? null} source={data?.source ?? null} onRefresh={load} onPick={setSelected} />
      <main className="mx-auto max-w-[1440px] pb-12 sm:px-6 sm:pt-5">
        <Telemetry data={data} />

        {error && (
          <div className="mx-3 mt-3 rounded-[5px] border border-[#e8c98f] bg-[#fbf3e2] px-3 py-2 text-[13px] text-[#7a5410] sm:mx-0">
            {error} — showing the latest available data. Retrying automatically.
          </div>
        )}

        <div className="mt-3 grid grid-cols-1 gap-4 sm:mt-4 xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-5">
          <section ref={boardRef} className="min-w-0 scroll-mt-24 border-y border-line bg-white sm:rounded-[6px] sm:border">
            <div className="flex items-end justify-between gap-3 border-b border-line px-3 sm:px-4">
              <div className="flex" role="tablist">
                {tabs.map((t) => (
                  <button
                    key={t.k}
                    role="tab"
                    aria-selected={tab === t.k}
                    onClick={() => setTab(t.k)}
                    className={"-mb-px flex items-center gap-1.5 border-b-2 px-2.5 pb-2 pt-2.5 text-[13.5px] transition sm:px-3 " + (tab === t.k ? "border-ink font-semibold text-ink" : "border-transparent text-mute hover:text-ink")}
                  >
                    {t.label}
                    {t.hint && <span className="num rounded-[3px] bg-sunk px-1 text-[10.5px] font-normal text-mute">{t.hint}</span>}
                  </button>
                ))}
              </div>
              <Attribution compact className="hidden pb-2.5 sm:inline" />
            </div>
            {tab === "board" && (
              <Scanner
                pools={pools}
                loading={!data}
                filters={filters}
                setFilters={setFilters}
                watch={watch}
                toggleWatch={toggleWatch}
                highlight={highlight}
                onHover={setHighlight}
                onPick={setSelected}
              />
            )}
            {tab === "heat" && <Heatmap pools={pools} loading={!data} onCell={(dex, ageF) => toBoard({ dex, age: ageF, tier: "all", watchOnly: false, sort: "score", dir: "desc" })} />}
            {tab === "map" && <BreakoutMap pools={pools} highlight={highlight} onHover={setHighlight} onPick={setSelected} loading={!data} />}
            <div className="border-t border-line px-3 py-2 sm:hidden"><Attribution compact /></div>
          </section>

          <aside className="flex min-w-0 flex-col gap-4 px-3 sm:px-0">
            <Briefing data={data} delta={delta} onPick={setSelected} />
            <DexMix data={data} onDex={(id) => toBoard({ dex: id })} />
          </aside>
        </div>

        <footer className="mx-3 mt-10 border-t border-line pt-5 text-[11.5px] leading-relaxed text-mute sm:mx-0">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-2xl space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="font-serif text-[17px] text-ink">Long-Tail Breakout Radar</span>
              </div>
              <div><Attribution /> · refreshed every 60s.</div>
              <div>
                Independent project built for the Long Tail Hackathon; not affiliated with or endorsed by CoinGecko. Breakout Score is computed by Long-Tail Breakout Radar, not a CoinGecko field. Not financial advice — micro-caps are extremely risky.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <BuilderAvatar size={26} />
              <a href="https://x.com/Nova_lyn90" target="_blank" rel="noopener noreferrer" className="text-ink-2 underline underline-offset-2 hover:text-ink">
                Built by @Nova_lyn90
              </a>
            </div>
          </div>
        </footer>
      </main>
      {selected && <Inspector pool={selected} onClose={() => setSelected(null)} watched={watch.has(selected.address)} onToggleWatch={() => toggleWatch(selected.address)} />}
    </div>
  );
}
