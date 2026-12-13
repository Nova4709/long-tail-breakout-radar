"use client";

import { useEffect, useRef, useState } from "react";
import type { Candle, PoolDetailResponse, RadarPool, TokenInfo } from "@/lib/types";
import { TIER_COLOR, age, compact, pct, price, shortAddr, usd } from "@/lib/format";
import { drawAlphaCard } from "@/lib/alphaCard";
import { Change, FlowBar, TierPill, TokenAvatar } from "./ui";
import PriceChart from "./PriceChart";
import Attribution, { SCORE_DISCLAIMER } from "./Attribution";

const FACTORS: { key: keyof RadarPool["scores"]; label: string; weight: string; color: string; hint: string }[] = [
  { key: "velocity", label: "Velocity", weight: "32%", color: "#f59e0b", hint: "24h Vol/Liq turnover + 1h acceleration" },
  { key: "buyerFlow", label: "Buyer Flow", weight: "26%", color: "#10b981", hint: "Buyer vs seller wallets, weighted by participation" },
  { key: "momentum", label: "Momentum", weight: "24%", color: "#06b6d4", hint: "5m / 1h / 6h / 24h price drift (tanh-damped)" },
  { key: "liquidityHealth", label: "Liquidity Health", weight: "18%", color: "#a78bfa", hint: "Long-tail sweet spot $25K–$2M, FDV/liq sanity" },
];

export default function Inspector({ pool: initial, onClose }: { pool: RadarPool; onClose: () => void }) {
  const [pool, setPool] = useState<RadarPool>(initial);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [token, setToken] = useState<TokenInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [warn, setWarn] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setPool(initial);
    setCandles([]);
    setToken(null);
    setLoading(true);
    setWarn(null);
    const ctrl = new AbortController();
    fetch("/api/solana/pool/" + initial.address, { signal: ctrl.signal })
      .then((r) => r.json() as Promise<PoolDetailResponse>)
      .then((d) => {
        if (d.pool) setPool(d.pool);
        setCandles(d.candles ?? []);
        setToken(d.token ?? null);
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

          {/* why it's breaking out */}
          <section className="card relative overflow-hidden p-4">
            <div className="absolute inset-y-0 left-0 w-1" style={{ background: TIER_COLOR[pool.tier] }} />
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em]" style={{ color: TIER_COLOR[pool.tier] }}>
              Why it&apos;s {pool.tier === "BREAKOUT" ? "breaking out" : pool.tier === "HEATING" ? "heating up" : pool.tier === "WATCH" ? "on watch" : "cooling"}
            </div>
            <h3 className="mt-1.5 text-[15px] font-semibold leading-snug text-white">{pool.insight.insightHeadline}</h3>
            <p className="mt-2 text-[13px] leading-relaxed text-zinc-300">{pool.insight.insightSummary}</p>
            <div className="mt-3 flex gap-2 rounded-lg border border-amber-500/20 bg-amber-500/[0.07] px-3 py-2 text-[12px] text-amber-100/90">
              <span className="font-mono font-semibold text-amber-300">Risk</span>
              <span>{pool.insight.riskNote}</span>
            </div>
            <div className="mt-2 text-[10px] text-zinc-600">Auto-generated from live pool metrics (velocity, buyer flow, 5m/1h/6h/24h acceleration, pool age, liquidity depth).</div>
          </section>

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
            <div className="mt-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[11px] leading-snug text-zinc-400">
              ⓘ {SCORE_DISCLAIMER} Score inputs: <Attribution className="!text-zinc-400" />.
            </div>
          </section>

          <TokenSafety token={token} loading={loading} baseSymbol={pool.baseSymbol} />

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

          <div className="text-center"><Attribution /></div>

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

function yesNo(v: string | null): { label: string; good: boolean | null } {
  if (!v) return { label: "—", good: null };
  const x = v.toLowerCase();
  if (x === "no" || x === "false" || x === "revoked") return { label: "Revoked", good: true };
  if (x === "yes" || x === "true") return { label: "Active", good: false };
  return { label: v, good: null };
}

function TokenSafety({ token, loading, baseSymbol }: { token: TokenInfo | null; loading: boolean; baseSymbol: string }) {
  if (loading) return <div className="skeleton h-40 w-full rounded-2xl" />;
  if (!token)
    return (
      <section className="card p-4 text-xs text-zinc-500">
        <div className="text-sm font-semibold text-white">Token Safety &amp; Fundamentals</div>
        <div className="mt-2">Token info for {"$" + baseSymbol} isn&apos;t available from the API right now.</div>
      </section>
    );
  const mint = yesNo(token.mintAuthority);
  const freeze = yesNo(token.freezeAuthority);
  const honeypot = token.isHoneypot ? token.isHoneypot.toLowerCase() : null;
  const gt = token.gtScore;
  const gtColor = gt === null ? "#71717a" : gt >= 70 ? "#10b981" : gt >= 40 ? "#f59e0b" : "#f43f5e";
  const cells: { label: string; value: string; color?: string }[] = [
    { label: "Holders", value: token.holdersCount !== null ? compact(token.holdersCount) : "—" },
    { label: "Top 10 hold", value: token.top10HolderPct !== null ? token.top10HolderPct.toFixed(1) + "%" : "—", color: token.top10HolderPct !== null && token.top10HolderPct > 50 ? "#fb7185" : undefined },
    { label: "Mint authority", value: mint.label, color: mint.good === null ? undefined : mint.good ? "#34d399" : "#fb7185" },
    { label: "Freeze authority", value: freeze.label, color: freeze.good === null ? undefined : freeze.good ? "#34d399" : "#fb7185" },
    { label: "FDV", value: usd(token.fdvUsd) },
    { label: "Market cap", value: usd(token.marketCapUsd) },
  ];
  if (honeypot && honeypot !== "unknown") cells.push({ label: "Honeypot", value: honeypot === "no" ? "No" : honeypot === "yes" ? "Yes" : honeypot, color: honeypot === "no" ? "#34d399" : "#fb7185" });
  if (token.developerHoldingPct !== null) cells.push({ label: "Dev holding", value: token.developerHoldingPct.toFixed(2) + "%" });
  const socials: { label: string; href: string }[] = [
    ...token.websites.map((w) => ({ label: w.replace(/^https?:\/\//, "").replace(/\/$/, "").slice(0, 28), href: w })),
    ...(token.twitter ? [{ label: "@" + token.twitter, href: "https://x.com/" + token.twitter }] : []),
    ...(token.telegram ? [{ label: "Telegram", href: "https://t.me/" + token.telegram }] : []),
    ...(token.discord && /^https?:/.test(token.discord) ? [{ label: "Discord", href: token.discord }] : []),
    ...(token.coingeckoCoinId ? [{ label: "CoinGecko page", href: "https://www.coingecko.com/en/coins/" + token.coingeckoCoinId }] : []),
  ];
  return (
    <section className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-white">Token Safety &amp; Fundamentals</div>
          <div className="text-[11px] text-zinc-500">
            {token.name ?? baseSymbol} · SPL token <span className="font-mono">{shortAddr(token.address)}</span>
            {token.gtVerified ? <span className="ml-1.5 rounded border border-emerald-500/30 px-1 text-emerald-300">GT verified</span> : null}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-wider text-zinc-500">GT Score</div>
          <div className="font-mono text-2xl font-bold tabular-nums" style={{ color: gtColor }}>{gt !== null ? gt.toFixed(0) : "—"}</div>
        </div>
      </div>
      {token.gtScoreDetails && (
        <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[10px]">
          {Object.entries(token.gtScoreDetails).map(([k, v]) => (
            <span key={k} className="rounded border border-white/[0.07] bg-white/[0.02] px-1.5 py-0.5 text-zinc-400">
              {k} <span className="text-zinc-200">{Math.round(v)}</span>
            </span>
          ))}
        </div>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums sm:grid-cols-4">
        {cells.map((c) => (
          <div key={c.label} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
            <div className="text-zinc-500">{c.label}</div>
            <div className="text-sm" style={{ color: c.color ?? "#e4e4e7" }}>{c.value}</div>
          </div>
        ))}
      </div>
      {token.description && <p className="mt-3 line-clamp-3 text-[12px] leading-relaxed text-zinc-400">{token.description}</p>}
      {socials.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {socials.map((s) => (
            <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" className="rounded-md border border-white/[0.08] px-2 py-1 text-[11px] text-zinc-300 transition hover:border-white/25">
              {s.label} ↗
            </a>
          ))}
        </div>
      )}
      <div className="mt-3 text-[10px] text-zinc-600">GT Score, holders and authority flags as reported by the GeckoTerminal / CoinGecko onchain token info endpoint. Missing fields are shown as “—”.</div>
    </section>
  );
}
