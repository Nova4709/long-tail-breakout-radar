"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RadarPool, RadarResponse } from "@/lib/types";
import { DEFAULT_FILTERS, type AgeF, type Filters } from "@/lib/filters";
import TopBar, { BuilderAvatar } from "./TopBar";
import { Drawer, NAV, SegmentedNav, Sidebar, type View } from "./Sidebar";
import BreakoutMap from "./BreakoutMap";
import Scanner from "./Scanner";
import Heatmap from "./Heatmap";
import Inspector from "./Inspector";
import { PanelHead } from "./DexMix";
import { diffRadar, type RefreshDelta } from "./Briefing";
import Attribution from "./Attribution";
import Overview from "./views/Overview";
import Launches from "./views/Launches";

const REFRESH_S = 60;
const WATCH_KEY = "ltbr.watchlist.v1";
type Theme = "dark" | "light";
const VIEWS = NAV.map((n) => n.id);

export default function Radar() {
  const [data, setData] = useState<RadarResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(REFRESH_S);
  const [selected, setSelected] = useState<RadarPool | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [delta, setDelta] = useState<RefreshDelta | null>(null);
  const [view, setViewState] = useState<View>("overview");
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [wFilters, setWFilters] = useState<Filters>({ ...DEFAULT_FILTERS, watchOnly: true });
  const [watch, setWatch] = useState<Set<string>>(new Set());
  const [theme, setTheme] = useState<Theme>("dark");
  const [drawer, setDrawer] = useState(false);
  const busy = useRef(false);
  const last = useRef<RadarResponse | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(WATCH_KEY);
      if (raw) setWatch(new Set(JSON.parse(raw) as string[]));
    } catch {
      /* ignore */
    }
    const t = document.documentElement.getAttribute("data-theme");
    if (t === "light" || t === "dark") setTheme(t);
    const h = window.location.hash.replace("#", "") as View;
    if (VIEWS.includes(h)) setViewState(h);
  }, []);

  const setView = useCallback((v: View) => {
    setViewState(v);
    try {
      history.replaceState(null, "", v === "overview" ? window.location.pathname : "#" + v);
    } catch {
      /* ignore */
    }
    window.scrollTo({ top: 0 });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((t) => {
      const n: Theme = t === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", n);
      try {
        localStorage.setItem("ltbr.theme", n);
      } catch {
        /* ignore */
      }
      return n;
    });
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
  const counts = useMemo(
    () => ({
      leaderboard: pools.length,
      launches: pools.filter((p) => p.ageHours !== null && p.ageHours < 48).length,
      watchlist: watch.size,
    }),
    [pools, watch]
  );
  const toBoard = (patch: Partial<Filters>) => {
    setFilters({ ...DEFAULT_FILTERS, ...patch });
    setView("leaderboard");
  };
  const meta = NAV.find((n) => n.id === view)!;
  const sideProps = { view, onView: setView, counts, theme, onTheme: toggleTheme, source: data?.source ?? null };

  return (
    <div className="min-h-screen">
      <Sidebar {...sideProps} />
      <Drawer {...sideProps} open={drawer} onClose={() => setDrawer(false)} />
      <div className="lg:pl-[240px]">
        <TopBar
          title={meta.title}
          sub={meta.sub}
          loading={loading}
          countdown={countdown}
          updatedAt={data?.generatedAt ?? null}
          onRefresh={load}
          onPick={setSelected}
          onMenu={() => setDrawer(true)}
          theme={theme}
          onTheme={toggleTheme}
        />
        <SegmentedNav view={view} onView={setView} counts={counts} />
        <main className="mx-auto max-w-[1280px] px-3 pb-12 pt-4 sm:px-6 sm:pt-6 lg:px-8">
          <h1 className="mb-3 font-serif text-[26px] leading-none text-ink lg:hidden">{meta.title}</h1>
          {error && (
            <div className="mb-4 rounded-lg border border-warn-line bg-warn-bg px-3 py-2 text-[13px] text-warn-ink">
              {error} — showing the latest available data. Retrying automatically.
            </div>
          )}
          <div key={view} className="view-in">
            {view === "overview" && (
              <Overview
                data={data}
                delta={delta}
                onPick={setSelected}
                onView={setView}
                onHeatCell={(dex, age) => toBoard({ dex: dex === "all" ? "all" : dex, age: age as AgeF })}
                onDex={(id) => toBoard({ dex: id })}
              />
            )}
            {view === "leaderboard" && (
              <section className="panel min-w-0 overflow-hidden">
                <PanelHead title="Breakout Leaderboard" right={<Attribution compact />} />
                <Scanner pools={pools} loading={!data} filters={filters} setFilters={setFilters} watch={watch} toggleWatch={toggleWatch} highlight={highlight} onHover={setHighlight} onPick={setSelected} />
              </section>
            )}
            {view === "launches" && <Launches pools={pools} loading={!data} watch={watch} toggleWatch={toggleWatch} onPick={setSelected} />}
            {view === "heatmap" && (
              <section className="panel overflow-hidden">
                <PanelHead title="Venue × pool age" right={<Attribution compact />} />
                <Heatmap pools={pools} loading={!data} onCell={(dex, age) => toBoard({ dex, age })} />
              </section>
            )}
            {view === "map" && (
              <section className="panel overflow-hidden">
                <PanelHead title="Liquidity vs. Breakout Score" right={<Attribution compact />} />
                <BreakoutMap pools={pools} highlight={highlight} onHover={setHighlight} onPick={setSelected} loading={!data} />
              </section>
            )}
            {view === "watchlist" && (
              <section className="panel min-w-0 overflow-hidden">
                <PanelHead title="Your watchlist" right={<span className="text-[11px] text-faint">saved in this browser</span>} />
                <Scanner pools={pools} loading={!data} filters={wFilters} setFilters={setWFilters} lockWatch watch={watch} toggleWatch={toggleWatch} highlight={highlight} onHover={setHighlight} onPick={setSelected} />
              </section>
            )}
          </div>

          <footer className="mt-12 border-t border-line pt-5 text-[11.5px] leading-relaxed text-mute">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="max-w-2xl space-y-1.5">
                <div className="font-serif text-[18px] text-ink">Long-Tail Breakout Radar</div>
                <div><Attribution /> · refreshed every 60s.</div>
                <div>
                  Independent project built for the Long Tail Hackathon; not affiliated with or endorsed by CoinGecko. Breakout Score is computed by Long-Tail Breakout Radar, not a CoinGecko field. Not financial advice — micro-caps are extremely risky.
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <BuilderAvatar size={28} />
                <a href="https://x.com/Nova_lyn90" target="_blank" rel="noopener noreferrer" className="text-ink-2 underline decoration-line-strong underline-offset-2 hover:text-ink">
                  Built by @Nova_lyn90
                </a>
              </div>
            </div>
          </footer>
        </main>
      </div>
      {selected && <Inspector pool={selected} theme={theme} onClose={() => setSelected(null)} watched={watch.has(selected.address)} onToggleWatch={() => toggleWatch(selected.address)} />}
    </div>
  );
}
