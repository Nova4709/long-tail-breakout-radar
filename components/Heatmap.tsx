"use client";

import { useMemo } from "react";
import type { RadarPool } from "@/lib/types";
import { AGE_BUCKETS, type AgeF } from "@/lib/filters";

interface Cell { n: number; avg: number; best: RadarPool | null }

function tint(avg: number, n: number): { bg: string; fg: string } {
  if (!n) return { bg: "transparent", fg: "var(--faint)" };
  const t = Math.max(0, Math.min(1, (avg - 20) / 65));
  // paper -> signal orange
  const a = 0.06 + t * 0.86;
  return { bg: `color-mix(in srgb, var(--signal) ${(a * 100).toFixed(1)}%, transparent)`, fg: a > 0.5 ? "#ffffff" : "var(--ink)" };
}

export default function Heatmap({ pools, onCell, loading, compact = false }: { pools: RadarPool[]; onCell: (dex: string, age: AgeF) => void; loading: boolean; compact?: boolean }) {
  const { rows } = useMemo(() => {
    const byDex = new Map<string, { name: string; pools: RadarPool[] }>();
    pools.forEach((p) => {
      const e = byDex.get(p.dexId) ?? { name: p.dexName, pools: [] };
      e.pools.push(p);
      byDex.set(p.dexId, e);
    });
    const dexRows = [...byDex.entries()].sort((a, b) => b[1].pools.length - a[1].pools.length).slice(0, compact ? 5 : 7);
    const mk = (ps: RadarPool[]): Cell[] =>
      AGE_BUCKETS.map((b) => {
        const xs = ps.filter((p) => b.test(p.ageHours));
        const best = xs.reduce<RadarPool | null>((m, p) => (!m || p.score > m.score ? p : m), null);
        return { n: xs.length, avg: xs.length ? xs.reduce((s, p) => s + p.score, 0) / xs.length : 0, best };
      });
    const rows = dexRows.map(([id, d]) => ({ id, name: d.name, cells: mk(d.pools) }));
    rows.push({ id: "all", name: "All venues", cells: mk(pools) });
    return { rows };
  }, [pools, compact]);

  if (loading) return <div className="skeleton m-4 h-72" />;

  return (
    <div className="p-3 sm:p-4">
      <div className={"mb-3 flex flex-wrap items-end justify-between gap-2 " + (compact ? "hidden" : "")}>
        <div>
          <div className="font-serif text-[20px] leading-tight text-ink">Where the heat is</div>
          <div className="text-[12px] text-mute">Average Breakout Score by venue × pool age. Tap a cell to filter the leaderboard.</div>
        </div>
        <div className="flex items-center gap-1.5 text-[10.5px] text-mute">
          <span>20</span>
          <span className="h-2 w-24" style={{ background: "linear-gradient(90deg, color-mix(in srgb, var(--signal) 6%, transparent), color-mix(in srgb, var(--signal) 92%, transparent))" }} />
          <span>85+</span>
        </div>
      </div>
      <div className="overflow-hidden rounded-lg border border-line">
        <table className="w-full table-fixed border-collapse text-[12px]">
          <thead>
            <tr className="bg-sunk text-[11px] text-mute">
              <th className="w-[30%] px-2.5 py-2 text-left font-medium sm:w-[26%]">Venue</th>
              {AGE_BUCKETS.map((b) => (
                <th key={b.k} className="border-l border-line px-1 py-2 text-center font-medium">{b.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={"border-t border-line " + (r.id === "all" ? "border-t-2 border-t-line-strong" : "")}>
                <td className={"truncate px-2.5 py-2 " + (r.id === "all" ? "font-semibold text-ink" : "text-ink-2")}>{r.name}</td>
                {r.cells.map((c, i) => {
                  const t = tint(c.avg, c.n);
                  return (
                    <td key={i} className="border-l border-line p-0">
                      <button
                        disabled={!c.n}
                        onClick={() => onCell(r.id, AGE_BUCKETS[i].k)}
                        title={c.best ? `Top: ${c.best.baseSymbol} (${c.best.score.toFixed(0)})` : "No pools"}
                        className="block h-full w-full px-1 py-1.5 text-center transition hover:outline hover:outline-2 hover:-outline-offset-2 hover:outline-ink disabled:cursor-default disabled:hover:outline-0"
                        style={{ background: t.bg, color: t.fg }}
                      >
                        {c.n ? (
                          <>
                            <span className="num block text-[14px] font-semibold leading-tight">{c.avg.toFixed(0)}</span>
                            <span className="block truncate text-[10px] leading-tight opacity-80">
                              {c.n}× · {c.best?.baseSymbol.slice(0, 8)}
                            </span>
                          </>
                        ) : (
                          <span className="block py-1.5 text-[11px]">—</span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={"mt-2 text-[11px] text-faint " + (compact ? "hidden" : "")}>Cell = average score · pool count · strongest token. Breakout Score is computed by Long-Tail Breakout Radar, not a CoinGecko field.</div>
    </div>
  );
}
