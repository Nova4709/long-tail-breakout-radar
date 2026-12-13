"use client";

import type { RadarPool, RadarResponse } from "@/lib/types";
import type { AgeF } from "@/lib/filters";
import { TIER_COLOR, age, price, pricePath, usd } from "@/lib/format";
import { scoreHistogram } from "@/lib/derive";
import { Change, ScoreCell, Sparkline, TokenAvatar, Icon } from "../ui";
import Telemetry from "../Telemetry";
import Heatmap from "../Heatmap";
import { Method, PanelHead, SignalMix, Venues } from "../DexMix";
import { deltaCells, type RefreshDelta } from "../Briefing";
import Attribution from "../Attribution";
import type { View } from "../Sidebar";

function Hero({ data, delta }: { data: RadarResponse | null; delta: RefreshDelta | null }) {
  if (!data) return <div className="skeleton h-[330px] w-full rounded-xl" />;
  const s = data.summary;
  const b = data.briefing;
  const n = s.breakouts;
  const hist = scoreHistogram(data.pools);
  const maxN = Math.max(...hist.map((h) => h.n), 1);
  const date = new Date(data.generatedAt).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const time = new Date(data.generatedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  const cells = deltaCells(delta);
  return (
    <section className="panel overflow-hidden" style={{ background: "linear-gradient(180deg, var(--elev), var(--surface))" }}>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-mute">
            <span className="flex items-center gap-1.5 font-medium text-ink-2"><span className="h-1.5 w-1.5 rounded-full bg-signal" />Solana · live read</span>
            <span>{date} · <span className="num">{time} UTC</span></span>
          </div>
          <h2 className="mt-4 font-serif text-[34px] leading-[1.08] text-ink sm:text-[46px]">
            {n > 0 ? (
              <>
                <span className="num text-signal">{n}</span> pool{n === 1 ? " is" : "s are"} breaking out on Solana right now.{" "}
              </>
            ) : (
              <>Nothing has crossed 75 yet — the long tail is quiet. </>
            )}
            {b.leadingDex && (
              <span className="text-mute">
                <span className="italic text-ink">{b.leadingDex.name}</span> is leading the heat.
              </span>
            )}
          </h2>
          {b.points[0] && <p className="mt-4 max-w-[640px] text-[14.5px] leading-relaxed text-ink-2">{b.points[0]}</p>}
          {b.points[1] && <p className="mt-1.5 max-w-[640px] text-[13.5px] leading-relaxed text-mute">{b.points[1]}</p>}
          <div className="mt-5"><Attribution /></div>
        </div>
        <div className="border-t border-line bg-sunk/60 p-5 lg:border-l lg:border-t-0">
          <div className="flex items-baseline justify-between">
            <span className="text-[12px] font-medium text-ink-2">Score distribution</span>
            <span className="num text-[11px] text-faint">{data.pools.length} pools</span>
          </div>
          <div className="mt-4 flex h-[132px] items-end gap-1.5">
            {hist.map((h) => (
              <div key={h.lo} className="flex h-full flex-1 flex-col justify-end" title={h.lo + "–" + (h.lo + 10) + ": " + h.n + " pools"}>
                <span className="num mb-1 text-center text-[10px] text-faint">{h.n || ""}</span>
                <div className="w-full rounded-t-[3px]" style={{ height: Math.max(h.n ? 3 : 0, (h.n / maxN) * 100) + "%", background: TIER_COLOR[h.tier], opacity: h.tier === "COOLING" ? 0.7 : 1 }} />
              </div>
            ))}
          </div>
          <div className="num mt-1.5 flex justify-between text-[10px] text-faint"><span>0</span><span>35</span><span>55</span><span>75</span><span>100</span></div>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-mute">
            {(["BREAKOUT", "HEATING", "WATCH", "COOLING"] as const).map((t) => (
              <span key={t} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: TIER_COLOR[t] }} />{t[0] + t.slice(1).toLowerCase()}</span>
            ))}
          </div>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="flex items-center justify-between px-5 pt-3 sm:px-7">
          <span className="text-[12px] font-semibold text-ink">Since last scan</span>
          <span className="text-[11px] text-faint">{delta ? "vs. the previous 60s scan" : "tracking"}</span>
        </div>
        {cells.length ? (
          <div className="grid grid-cols-2 gap-px px-0 pb-1 pt-2 sm:grid-cols-4">
            {cells.map((c) => (
              <div key={c.label} className="px-5 py-2.5 sm:px-7">
                <div className="text-[11.5px] text-mute">{c.label}</div>
                <div className={"num mt-0.5 text-[20px] font-semibold " + (c.tone === "up" ? "text-up" : c.tone === "down" ? "text-down" : "text-ink")}>{c.value}</div>
                <div className="mt-0.5 truncate text-[11px] text-faint">{c.sub}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="px-5 pb-4 pt-2 text-[13px] text-mute sm:px-7">First scan loaded. The next refresh will be diffed against it: new breakouts, biggest score gain and drop, and pools entering or leaving the board.</div>
        )}
      </div>
    </section>
  );
}

function TopCard({ p, onPick }: { p: RadarPool; onPick: (p: RadarPool) => void }) {
  return (
    <button onClick={() => onPick(p)} className="panel group flex min-w-0 flex-col p-3.5 text-left transition hover:border-line-strong">
      <div className="flex items-center gap-2.5">
        <TokenAvatar symbol={p.baseSymbol} url={p.imageUrl} size={34} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14.5px] font-semibold text-ink">{p.baseSymbol} <span className="text-[12px] font-normal text-faint">/ {p.quoteSymbol}</span></div>
          <div className="truncate text-[11.5px] text-mute">{p.dexName} · <span className="num">{age(p.ageHours)}</span></div>
        </div>
        <ScoreCell score={p.score} tier={p.tier} compact />
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <div>
          <div className="num text-[15px] text-ink">{price(p.priceUsd)}</div>
          <div className="text-[12px]"><Change v={p.change.h24} /> <span className="text-faint">24h</span></div>
        </div>
        <Sparkline values={pricePath(p)} width={92} height={32} />
      </div>
      <p className="mt-3 line-clamp-2 min-h-[34px] text-[12px] leading-snug text-mute">{p.insight.insightSnippet}</p>
    </button>
  );
}

export default function Overview(props: {
  data: RadarResponse | null;
  delta: RefreshDelta | null;
  onPick: (p: RadarPool) => void;
  onView: (v: View) => void;
  onHeatCell: (dex: string, age: AgeF) => void;
  onDex: (id: string) => void;
}) {
  const { data } = props;
  const pools = data?.pools ?? [];
  const top = pools.slice().sort((a, b) => b.score - a.score).slice(0, 5);
  const fresh = pools.filter((p) => p.ageHours !== null && p.ageHours < 48).sort((a, b) => (a.ageHours ?? 0) - (b.ageHours ?? 0)).slice(0, 5);
  return (
    <div className="space-y-4 sm:space-y-5">
      <Hero data={data} delta={props.delta} />
      <Telemetry data={data} />

      <section>
        <div className="mb-2.5 flex items-end justify-between px-0.5">
          <h3 className="font-serif text-[24px] leading-none text-ink">Top breakouts</h3>
          <button onClick={() => props.onView("leaderboard")} className="flex items-center gap-1 text-[12.5px] text-mute hover:text-ink">Full leaderboard <Icon name="arrow" size={13} /></button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {!data && Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-[150px] rounded-xl" />)}
          {top.map((p) => <TopCard key={p.address} p={p} onPick={props.onPick} />)}
        </div>
      </section>

      <div className="grid gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <section className="panel overflow-hidden">
            <PanelHead title="Where the heat is" right={<button onClick={() => props.onView("heatmap")} className="flex items-center gap-1 text-[12px] text-mute hover:text-ink">Open heat grid <Icon name="arrow" size={12} /></button>} />
            <Heatmap pools={pools} loading={!data} compact onCell={props.onHeatCell} />
          </section>
          <section className="panel overflow-hidden">
            <PanelHead title="Fresh launches" right={<button onClick={() => props.onView("launches")} className="flex items-center gap-1 text-[12px] text-mute hover:text-ink">All launches <Icon name="arrow" size={12} /></button>} />
            {!data && <div className="skeleton m-4 h-32" />}
            {data && fresh.length === 0 && <div className="px-4 py-8 text-center text-[13px] text-mute">No pools younger than 48h on the board right now.</div>}
            <ul>
              {fresh.map((p) => (
                <li key={p.address}>
                  <button onClick={() => props.onPick(p)} className="flex w-full items-center gap-3 border-b border-line/70 px-4 py-2.5 text-left last:border-0 hover:bg-hover">
                    <TokenAvatar symbol={p.baseSymbol} url={p.imageUrl} size={28} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-semibold text-ink">{p.baseSymbol} <span className="text-[11.5px] font-normal text-faint">{p.dexName}</span></div>
                      <div className="num truncate text-[11px] text-mute">liq {usd(p.liquidityUsd)} · vol {usd(p.volume.h24)}</div>
                    </div>
                    <span className="num rounded-md bg-sunk px-1.5 py-0.5 text-[11px] text-signal">{age(p.ageHours)}</span>
                    <ScoreCell score={p.score} tier={p.tier} compact />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <SignalMix data={data} />
          <Venues data={data} onDex={props.onDex} />
          <Method />
        </div>
      </div>
    </div>
  );
}
