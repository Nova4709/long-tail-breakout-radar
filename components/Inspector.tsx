"use client";

import { useEffect, useRef, useState } from "react";
import type { Candle, PoolDetailResponse, RadarPool } from "@/lib/types";
import { TIER_COLOR, age, compact, pct, price, shortAddr, usd } from "@/lib/format";
import { drawAlphaCard } from "@/lib/alphaCard";
import { Change, FlowBar, TierPill, TokenAvatar } from "./ui";
import PriceChart from "./PriceChart";

const FACTORS: { key: keyof RadarPool["scores"]; label: string; weight: string; color: string; hint: string }[] = [
  { key: "velocity", label: "Velocity", weight: "32%", color: "#f59e0b", hint: "24h Vol/Liq turnover + 1h acceleration" },
  { key: "buyerFlow", label: "Buyer Flow", weight: "26%", color: "#10b981", hint: "Buyer vs seller wallets, weighted by participation" },
  { key: "momentum", label: "Momentum", weight: "24%", color: "#06b6d4", hint: "5m / 1h / 6h / 24h price drift (tanh-damped)" },
  { key: "liquidityHealth", label: "Liquidity Health", weight: "18%", color: "#a78bfa", hint: "Long-tail sweet spot $25K–$2M, FDV/liq sanity" },
];

export default function Inspector({ pool: initial, onClose }: { pool: RadarPool; onClose: () => void }) {
  const [pool, setPool] = useState<RadarPool>(initial);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [loading, setLoading] = useState(true);
  const [warn, setWarn] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setPool(initial);
    setCandles([]);
    setLoading(true);
    setWarn(null);
    const ctrl = new AbortController();
    fetch("/api/solana/pool/" + initial.address, { signal: ctrl.signal })
      .then((r) => r.json() as Promise<PoolDetailResponse>)
      .then((d) => {
        if (d.pool) setPool(d.pool);
        setCandles(d.candles ?? []);
        if (d.warnings?.length) setWarn(d.warnings.join(" · "));
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setWarn("Live detail unavailable — showing radar snapshot");
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [initial]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  useEffect(() => {
    if (canvasRef.current) drawAlphaCard(canvasRef.current, pool, candles.map((c) => c.c));
  }, [pool, candles]);

  const download = () => {
    const c = canvasRef.current;
    if (!c) return;
    c.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `long-tail-radar-${pool.baseSymbol.replace(/[^a-z0-9]/gi, "")}-${Math.round(pool.score)}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }, "image/png");
  };

  const shareText = `$${pool.baseSymbol} just scored ${pool.score.toFixed(0)}/100 on the Long-Tail Breakout Radar 📡\n\n${pool.velocity.toFixed(1)}x vol/liq · ${pct(pool.change.h24)} 24h · ${usd(pool.liquidityUsd)} liq on ${pool.dexName}\n\nSolana × @coingecko API`;

  const shareX = async () => {
    // Copy the PNG to clipboard (where supported) so it can be pasted straight into the post.
    const c = canvasRef.current;
    if (c && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      try {
        const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/png"));
        if (blob) {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          setCopied(true);
          setTimeout(() => setCopied(false), 4000);
        }
      } catch {
        /* clipboard not permitted — still open the intent */
      }
    }
    const url = `https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(window.location.origin)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const frames = [
    { k: "m5", label: "5m" },
    { k: "h1", label: "1h" },
    { k: "h6", label: "6h" },
    { k: "h24", label: "24h" },
  ] as const;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="drawer-in relative flex h-full w-full max-w-[640px] flex-col overflow-y-auto border-l border-white/[0.08] bg-[#07090d] scrollbar-thin">
        {/* header */}
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-white/[0.08] bg-[#07090d]/95 px-5 py-4 backdrop-blur">
          <TokenAvatar symbol={pool.baseSymbol} url={pool.imageUrl} size={40} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-lg font-semibold text-white">{pool.baseSymbol}</span>
              <span className="text-sm text-zinc-500">/ {pool.quoteSymbol}</span>
              <TierPill tier={pool.tier} score={pool.score} />
            </div>
            <div className="truncate text-xs text-zinc-500">
              {pool.baseName} · {pool.dexName} · age {age(pool.ageHours)} · <span className="font-mono">{shortAddr(pool.address)}</span>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg border border-white/10 p-2 text-zinc-400 transition hover:text-white">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>

        <div className="space-y-5 p-5">
          {warn && <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">{warn}</div>}

          {/* price + chart */}
          <section className="card p-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums text-white">{price(pool.priceUsd)}</div>
                <div className="mt-0.5 flex gap-3 text-xs">
                  <span className="text-zinc-500">1h <Change v={pool.change.h1} /></span>
                  <span className="text-zinc-500">6h <Change v={pool.change.h6} /></span>
                  <span className="text-zinc-500">24h <Change v={pool.change.h24} /></span>
                </div>
              </div>
              <div className="text-right font-mono text-[11px] tabular-nums text-zinc-500">
                <div>FDV {usd(pool.fdvUsd)}</div>
                <div>Liq {usd(pool.liquidityUsd)} · Vol {usd(pool.volume.h24)}</div>
              </div>
            </div>
            <div className="mt-3">
              <PriceChart candles={candles} loading={loading} />
            </div>
          </section>

          {/* score breakdown */}
          <section className="card p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-white">4-Factor Breakout Score</div>
              <div className="font-mono text-2xl font-bold tabular-nums" style={{ color: TIER_COLOR[pool.tier] }}>
                {pool.score.toFixed(1)}
              </div>
            </div>
            <div className="mt-4 space-y-3.5">
              {FACTORS.map((f) => {
                const v = pool.scores[f.key];
                return (
                  <div key={f.key}>
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-zinc-200">
                        {f.label} <span className="text-zinc-600">· {f.weight}</span>
                      </span>
                      <span className="font-mono tabular-nums" style={{ color: f.color }}>{v}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-white/5">
                      <div className="h-1.5 rounded-full transition-all" style={{ width: v + "%", background: f.color }} />
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-600">{f.hint}</div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
                <div className="text-zinc-500">Vol/Liq</div>
                <div className="text-sm text-amber-300">{pool.velocity.toFixed(2)}x</div>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
                <div className="text-zinc-500">1h Buy ratio</div>
                <div className="text-sm text-emerald-300">{Math.round(pool.buyRatio1h * 100)}%</div>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
                <div className="text-zinc-500">1h Volume</div>
                <div className="text-sm text-zinc-200">{usd(pool.volume.h1)}</div>
              </div>
            </div>
          </section>

          {/* flow */}
          <section className="card p-4">
            <div className="text-sm font-semibold text-white">Transaction Flow</div>
            <div className="mt-3 space-y-3">
              {frames.map(({ k, label }) => {
                const t = pool.txns[k];
                const tot = t.buys + t.sells;
                return (
                  <div key={k} className="grid grid-cols-[36px_1fr_auto] items-center gap-3">
                    <span className="font-mono text-xs text-zinc-500">{label}</span>
                    <div>
                      <FlowBar buys={t.buys} sells={t.sells} height={8} />
                      <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums text-zinc-500">
                        <span className="text-emerald-400">{compact(t.buys)} buys · {compact(t.buyers)} wallets</span>
                        <span className="text-rose-400">{compact(t.sells)} sells · {compact(t.sellers)} wallets</span>
                      </div>
                    </div>
                    <span className="w-12 text-right font-mono text-xs tabular-nums text-zinc-300">
                      {tot ? Math.round((t.buys / tot) * 100) : 50}%
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* alpha card */}
          <section className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-white">Shareable Alpha Card</div>
                <div className="text-[11px] text-zinc-500">1200×630 PNG · drawn live with HTML5 canvas</div>
              </div>
              <div className="flex gap-2">
                <button onClick={download} className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20">
                  ↓ Download PNG
                </button>
                <button onClick={shareX} className="rounded-lg border border-white/15 bg-white px-3 py-1.5 font-mono text-xs font-semibold text-black transition hover:bg-zinc-200">
                  Share on 𝕏
                </button>
              </div>
            </div>
            {copied && <div className="mt-2 text-[11px] text-emerald-400">Card copied to clipboard — paste it into your post.</div>}
            <canvas ref={canvasRef} className="mt-3 aspect-[1200/630] w-full rounded-lg border border-white/[0.08]" />
          </section>

          {/* links */}
          <section className="grid grid-cols-2 gap-2 pb-6 sm:grid-cols-3">
            <a className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-center text-xs text-zinc-300 transition hover:border-white/20" href={`https://www.geckoterminal.com/solana/pools/${pool.address}`} target="_blank" rel="noopener noreferrer">
              GeckoTerminal ↗
            </a>
            <a className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-center text-xs text-zinc-300 transition hover:border-white/20" href={`https://solscan.io/account/${pool.address}`} target="_blank" rel="noopener noreferrer">
              Solscan (pool) ↗
            </a>
            {pool.baseAddress && (
              <a className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-center text-xs text-zinc-300 transition hover:border-white/20" href={`https://solscan.io/token/${pool.baseAddress}`} target="_blank" rel="noopener noreferrer">
                Solscan (token) ↗
              </a>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
