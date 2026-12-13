"use client";

import { useEffect, useRef, useState } from "react";
import type { Candle, PoolDetailResponse, RadarPool, TokenInfo } from "@/lib/types";
import { TIER_COLOR, TIER_LABEL, age, compact, pct, price, shortAddr, usd } from "@/lib/format";
import { drawAlphaCard } from "@/lib/alphaCard";
import { Change, FlowBar, Star, TokenAvatar } from "./ui";
import PriceChart from "./PriceChart";
import Attribution, { SCORE_DISCLAIMER } from "./Attribution";

const FACTORS: { key: keyof RadarPool["scores"]; label: string; weight: string; hint: string }[] = [
  { key: "velocity", label: "Velocity", weight: "32%", hint: "24h Vol/Liq turnover + 1h acceleration" },
  { key: "buyerFlow", label: "Buyer flow", weight: "26%", hint: "Buyer vs seller wallets, weighted by participation" },
  { key: "momentum", label: "Momentum", weight: "24%", hint: "5m / 1h / 6h / 24h price drift (tanh-damped)" },
  { key: "liquidityHealth", label: "Liquidity health", weight: "18%", hint: "Long-tail sweet spot $25K–$2M, FDV/liq sanity" },
];

function Block({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t border-line px-4 py-4 sm:px-5">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-[12px] font-semibold text-ink">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

export default function Inspector({ pool: initial, onClose, watched, onToggleWatch, theme }: { pool: RadarPool; onClose: () => void; watched: boolean; onToggleWatch: () => void; theme: "dark" | "light" }) {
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
    if (canvasRef.current) drawAlphaCard(canvasRef.current, pool, candles.map((c) => c.c), theme);
  }, [pool, candles, theme]);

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

  const shareText = `$${pool.baseSymbol} just scored ${pool.score.toFixed(0)}/100 on the Long-Tail Breakout Radar\n\n${pool.velocity.toFixed(1)}x vol/liq · ${pct(pool.change.h24)} 24h · ${usd(pool.liquidityUsd)} liq on ${pool.dexName}\n\nSolana × @coingecko API`;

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
  const tc = TIER_COLOR[pool.tier];
  const verb = pool.tier === "BREAKOUT" ? "breaking out" : pool.tier === "HEATING" ? "heating up" : pool.tier === "WATCH" ? "on watch" : "cooling";

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/55" onClick={onClose} />
      <aside className="sheet-in relative flex h-full w-full max-w-[620px] flex-col overflow-y-auto border-l border-line bg-surface scrollbar-thin">
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-surface px-4 py-3 sm:px-5">
          <TokenAvatar symbol={pool.baseSymbol} url={pool.imageUrl} size={38} />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <span className="truncate font-serif text-[26px] leading-none text-ink">{pool.baseSymbol}</span>
              <span className="text-[13px] text-faint">/ {pool.quoteSymbol}</span>
            </div>
            <div className="mt-1 truncate text-[12px] text-mute">
              {pool.baseName} · {pool.dexName} · age {age(pool.ageHours)} · <span className="num">{shortAddr(pool.address)}</span>
            </div>
          </div>
          <Star on={watched} onClick={onToggleWatch} label={watched ? "Remove from watchlist" : "Add to watchlist"} />
          <button onClick={onClose} aria-label="Close" className="ml-1 flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-2 hover:border-ink">
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>

        {warn && <div className="mx-4 mt-3 rounded-lg border border-warn-line bg-warn-bg px-3 py-2 text-[12px] text-warn-ink sm:mx-5">{warn}</div>}

        {/* price strip */}
        <div className="grid grid-cols-[1fr_auto] items-end gap-3 px-4 pb-3 pt-4 sm:px-5">
          <div>
            <div className="num text-[28px] font-semibold leading-none text-ink">{price(pool.priceUsd)}</div>
            <div className="num mt-1.5 flex flex-wrap gap-x-3 text-[12px] text-mute">
              <span>5m <Change v={pool.change.m5} /></span>
              <span>1h <Change v={pool.change.h1} /></span>
              <span>6h <Change v={pool.change.h6} /></span>
              <span>24h <Change v={pool.change.h24} /></span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-mute">Breakout Score</div>
            <div className="num text-[34px] font-semibold leading-none" style={{ color: tc }}>{pool.score.toFixed(0)}</div>
            <div className="text-[11px] font-medium" style={{ color: tc }}>{TIER_LABEL[pool.tier]}</div>
          </div>
        </div>
        <div className="num grid grid-cols-4 border-t border-line text-[11px]">
          {[["FDV", usd(pool.fdvUsd)], ["Liquidity", usd(pool.liquidityUsd)], ["24h vol", usd(pool.volume.h24)], ["Vol/Liq", pool.velocity.toFixed(2) + "×"]].map(([l, v], i) => (
            <div key={l} className={"px-3 py-2 sm:px-4 " + (i ? "border-l border-line" : "")}>
              <div className="text-mute">{l}</div>
              <div className="mt-0.5 text-[13px] text-ink">{v}</div>
            </div>
          ))}
        </div>

        <div className="border-t border-line px-3 py-3 sm:px-4">
          <PriceChart candles={candles} loading={loading} />
        </div>

        <section className="border-t border-line px-4 py-4 sm:px-5" style={{ boxShadow: `inset 3px 0 0 ${tc}` }}>
          <div className="text-[12px] font-semibold" style={{ color: tc }}>Why it&apos;s {verb}</div>
          <h3 className="mt-1 font-serif text-[21px] leading-[1.2] text-ink">{pool.insight.insightHeadline}</h3>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-2">{pool.insight.insightSummary}</p>
          <div className="mt-3 flex gap-2 rounded-lg border border-warn-line bg-warn-bg px-3 py-2 text-[12.5px] text-warn-ink">
            <span className="font-semibold">Risk</span>
            <span>{pool.insight.riskNote}</span>
          </div>
          <div className="mt-2 text-[11px] text-faint">Generated from live pool metrics: velocity, buyer flow, 5m/1h/6h/24h acceleration, pool age and liquidity depth.</div>
        </section>

        <Block title="4-factor Breakout Score" right={<span className="num text-[13px] font-semibold" style={{ color: tc }}>{pool.score.toFixed(1)} / 100</span>}>
          <div className="space-y-3">
            {FACTORS.map((f) => {
              const v = pool.scores[f.key];
              return (
                <div key={f.key} className="grid grid-cols-[118px_1fr_32px] items-center gap-3">
                  <div>
                    <div className="text-[12.5px] text-ink">{f.label}</div>
                    <div className="text-[10.5px] text-faint">weight {f.weight}</div>
                  </div>
                  <div>
                    <div className="h-[6px] bg-track"><div className="h-full bg-ink" style={{ width: v + "%" }} /></div>
                    <div className="mt-1 truncate text-[10.5px] text-mute">{f.hint}</div>
                  </div>
                  <span className="num text-right text-[13px] font-semibold text-ink">{v}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 rounded-lg bg-sunk px-3 py-2 text-[11.5px] leading-snug text-mute">
            {SCORE_DISCLAIMER} Score inputs: <Attribution />.
          </div>
        </Block>

        <TokenSafety token={token} loading={loading} baseSymbol={pool.baseSymbol} />

        <Block title="Buy / sell flow" right={<span className="text-[11px] text-faint">transactions · unique wallets</span>}>
          <div className="space-y-3">
            {frames.map(({ k, label }) => {
              const t = pool.txns[k];
              const tot = t.buys + t.sells;
              return (
                <div key={k} className="grid grid-cols-[30px_1fr_40px] items-center gap-3">
                  <span className="num text-[12px] text-mute">{label}</span>
                  <div>
                    <FlowBar buys={t.buys} sells={t.sells} height={6} />
                    <div className="num mt-1 flex justify-between text-[10.5px]">
                      <span className="text-up">{compact(t.buys)} buys · {compact(t.buyers)} wallets</span>
                      <span className="text-down">{compact(t.sells)} sells · {compact(t.sellers)} wallets</span>
                    </div>
                  </div>
                  <span className="num text-right text-[12.5px] text-ink">{tot ? Math.round((t.buys / tot) * 100) : 50}%</span>
                </div>
              );
            })}
          </div>
        </Block>

        <Block title="Alpha card" right={<span className="text-[11px] text-faint">1200×630 PNG</span>}>
          <canvas ref={canvasRef} className="aspect-[1200/630] w-full rounded-md border border-line" />
          <div className="mt-3 flex gap-2">
            <button onClick={download} className="h-9 flex-1 rounded-lg bg-ink text-[13px] font-medium text-on-ink hover:opacity-90">Download PNG</button>
            <button onClick={shareX} className="h-9 flex-1 rounded-lg border border-line text-[13px] font-medium text-ink hover:border-ink">Share on X</button>
          </div>
          {copied && <div className="mt-2 text-[12px] text-up">Card copied to clipboard — paste it into your post.</div>}
        </Block>

        <section className="border-t border-line px-4 py-4 sm:px-5">
          <div className="grid grid-cols-3 gap-2">
            <a className="rounded-lg border border-line px-2 py-2 text-center text-[12px] text-ink-2 hover:border-ink" href={`https://www.geckoterminal.com/solana/pools/${pool.address}`} target="_blank" rel="noopener noreferrer">GeckoTerminal ↗</a>
            <a className="rounded-lg border border-line px-2 py-2 text-center text-[12px] text-ink-2 hover:border-ink" href={`https://solscan.io/account/${pool.address}`} target="_blank" rel="noopener noreferrer">Solscan pool ↗</a>
            {pool.baseAddress ? (
              <a className="rounded-lg border border-line px-2 py-2 text-center text-[12px] text-ink-2 hover:border-ink" href={`https://solscan.io/token/${pool.baseAddress}`} target="_blank" rel="noopener noreferrer">Solscan token ↗</a>
            ) : <span />}
          </div>
          <div className="mt-3 pb-4 text-center"><Attribution /></div>
        </section>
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
  if (loading) return <div className="border-t border-line p-5"><div className="skeleton h-32 w-full" /></div>;
  if (!token)
    return (
      <Block title="Token safety & fundamentals">
        <div className="text-[12.5px] text-mute">Token info for {"$" + baseSymbol} isn&apos;t available from the API right now.</div>
      </Block>
    );
  const mint = yesNo(token.mintAuthority);
  const freeze = yesNo(token.freezeAuthority);
  const honeypot = token.isHoneypot ? token.isHoneypot.toLowerCase() : null;
  const gt = token.gtScore;
  const gtColor = gt === null ? "var(--mute)" : gt >= 70 ? "var(--up)" : gt >= 40 ? "var(--ochre)" : "var(--down)";
  const G = "var(--up)", R = "var(--down)";
  const cells: { label: string; value: string; color?: string }[] = [
    { label: "Holders", value: token.holdersCount !== null ? compact(token.holdersCount) : "—" },
    { label: "Top 10 hold", value: token.top10HolderPct !== null ? token.top10HolderPct.toFixed(1) + "%" : "—", color: token.top10HolderPct !== null && token.top10HolderPct > 50 ? R : undefined },
    { label: "Mint authority", value: mint.label, color: mint.good === null ? undefined : mint.good ? G : R },
    { label: "Freeze authority", value: freeze.label, color: freeze.good === null ? undefined : freeze.good ? G : R },
    { label: "FDV", value: usd(token.fdvUsd) },
    { label: "Market cap", value: usd(token.marketCapUsd) },
  ];
  if (honeypot && honeypot !== "unknown") cells.push({ label: "Honeypot", value: honeypot === "no" ? "No" : honeypot === "yes" ? "Yes" : honeypot, color: honeypot === "no" ? G : R });
  if (token.developerHoldingPct !== null) cells.push({ label: "Dev holding", value: token.developerHoldingPct.toFixed(2) + "%" });
  const socials: { label: string; href: string }[] = [
    ...token.websites.map((w) => ({ label: w.replace(/^https?:\/\//, "").replace(/\/$/, "").slice(0, 28), href: w })),
    ...(token.twitter ? [{ label: "@" + token.twitter, href: "https://x.com/" + token.twitter }] : []),
    ...(token.telegram ? [{ label: "Telegram", href: "https://t.me/" + token.telegram }] : []),
    ...(token.discord && /^https?:/.test(token.discord) ? [{ label: "Discord", href: token.discord }] : []),
    ...(token.coingeckoCoinId ? [{ label: "CoinGecko page", href: "https://www.coingecko.com/en/coins/" + token.coingeckoCoinId }] : []),
  ];
  return (
    <Block
      title="Token safety & fundamentals"
      right={
        <span className="flex items-baseline gap-1.5 text-[11px] text-mute">
          GT Score <span className="num text-[18px] font-semibold" style={{ color: gtColor }}>{gt !== null ? gt.toFixed(0) : "—"}</span>
        </span>
      }
    >
      <div className="-mt-1 mb-2 text-[11.5px] text-mute">
        {token.name ?? baseSymbol} · SPL token <span className="num">{shortAddr(token.address)}</span>
        {token.gtVerified ? <span className="ml-1.5 rounded border border-up/40 px-1 text-up">GT verified</span> : null}
      </div>
      <div className="num grid grid-cols-2 border-l border-t border-line text-[11px] sm:grid-cols-4">
        {cells.map((c) => (
          <div key={c.label} className="border-b border-r border-line px-2.5 py-2">
            <div className="text-mute">{c.label}</div>
            <div className="mt-0.5 text-[13px]" style={{ color: c.color ?? "var(--ink)" }}>{c.value}</div>
          </div>
        ))}
      </div>
      {token.gtScoreDetails && (
        <div className="num mt-2.5 flex flex-wrap gap-1.5 text-[10.5px]">
          {Object.entries(token.gtScoreDetails).map(([k, v]) => (
            <span key={k} className="rounded bg-sunk px-1.5 py-0.5 text-mute">{k} <span className="text-ink">{Math.round(v)}</span></span>
          ))}
        </div>
      )}
      {token.description && <p className="mt-3 line-clamp-3 text-[12.5px] leading-relaxed text-ink-2">{token.description}</p>}
      {socials.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {socials.map((s) => (
            <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" className="rounded-md border border-line px-2 py-1 text-[11.5px] text-ink-2 hover:border-ink">{s.label} ↗</a>
          ))}
        </div>
      )}
      <div className="mt-3 text-[10.5px] text-faint">GT Score, holders and authority flags as reported by the GeckoTerminal / CoinGecko onchain token info endpoint. Missing fields show as “—”.</div>
    </Block>
  );
}
