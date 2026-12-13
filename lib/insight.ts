import type { RadarPool, PoolInsight, Briefing } from "./types";
import { usd, pct } from "./format";

/*
 * Analytics-track insight engine: turns raw pool metrics into plain-English
 * "why is this breaking out" explanations + a risk note. 100% deterministic,
 * computed from live CoinGecko Onchain / GeckoTerminal metrics — no LLM, no fabricated data.
 */

type InsightInput = Pick<
  RadarPool,
  "baseSymbol" | "dexName" | "liquidityUsd" | "fdvUsd" | "ageHours" | "change" | "volume" | "txns" | "velocity" | "buyRatio1h" | "scores" | "score" | "tier"
>;

const fmtX = (n: number) => (n >= 10 ? n.toFixed(0) : n.toFixed(1)) + "x";

export function generateInsight(p: InsightInput): PoolInsight {
  const t1 = p.txns.h1;
  const t6 = p.txns.h6;
  const wallets1h = t1.buyers + t1.sellers;
  const buyerShare = wallets1h > 0 ? t1.buyers / wallets1h : 0.5;
  const hourlyAvg = p.volume.h24 / 24;
  const accel = hourlyAvg > 0 ? p.volume.h1 / hourlyAvg : 0;
  const m5Pace = p.volume.h1 > 0 ? (p.volume.m5 * 12) / p.volume.h1 : 0;
  const fresh = p.ageHours !== null && p.ageHours < 48;
  const veryFresh = p.ageHours !== null && p.ageHours < 6;
  const fdvRatio = p.fdvUsd && p.liquidityUsd > 0 ? p.fdvUsd / p.liquidityUsd : null;

  // ---- Rank candidate drivers by strength, pick the top two for the headline/summary
  const drivers: { w: number; head: string; text: string }[] = [];
  if (p.velocity >= 3)
    drivers.push({
      w: Math.min(3, p.velocity / 4),
      head: "liquidity is turning over " + fmtX(p.velocity) + " a day",
      text: usd(p.volume.h24) + " traded in 24h against only " + usd(p.liquidityUsd) + " of liquidity (" + fmtX(p.velocity) + " turnover) — the pool is being worked far harder than a typical Solana pair.",
    });
  if (accel >= 1.6)
    drivers.push({
      w: Math.min(3, accel / 1.5),
      head: "volume is accelerating " + fmtX(accel) + " vs its 24h pace",
      text: "The last hour printed " + usd(p.volume.h1) + ", " + fmtX(accel) + " the 24h hourly average" + (m5Pace >= 1.5 ? ", and the last 5 minutes are running even hotter (" + fmtX(m5Pace) + " the 1h pace)" : "") + ".",
    });
  if (buyerShare >= 0.56 && wallets1h >= 20)
    drivers.push({
      w: (buyerShare - 0.5) * 12 + Math.log10(1 + wallets1h) / 2,
      head: Math.round(buyerShare * 100) + "% of active wallets are buying",
      text: t1.buyers + " buyer wallets vs " + t1.sellers + " sellers in the last hour (" + Math.round(p.buyRatio1h * 100) + "% of trades are buys) — demand is broad-based, not one whale.",
    });
  const allUp = p.change.m5 > 0 && p.change.h1 > 0 && p.change.h6 > 0 && p.change.h24 > 0;
  if (allUp && p.change.h1 >= 3)
    drivers.push({
      w: 1 + Math.min(2, p.change.h1 / 25),
      head: "price is green on every timeframe",
      text: "Momentum is stacked: 5m " + pct(p.change.m5) + ", 1h " + pct(p.change.h1) + ", 6h " + pct(p.change.h6) + ", 24h " + pct(p.change.h24) + ".",
    });
  else if (p.change.h1 >= 10)
    drivers.push({
      w: 1 + Math.min(2, p.change.h1 / 30),
      head: "price is up " + pct(p.change.h1) + " in the last hour",
      text: "Short-term momentum is strong (1h " + pct(p.change.h1) + ", 24h " + pct(p.change.h24) + ").",
    });
  if (fresh && wallets1h >= 40)
    drivers.push({
      w: veryFresh ? 2.2 : 1.5,
      head: "a fresh " + Math.max(1, Math.round(p.ageHours ?? 0)) + "h-old pool is drawing real traders",
      text: "Launched only " + (p.ageHours! < 1 ? Math.max(1, Math.round(p.ageHours! * 60)) + " minutes" : Math.round(p.ageHours!) + " hours") + " ago on " + p.dexName + ", yet already " + wallets1h + " unique wallets traded it in the last hour.",
    });
  if (p.liquidityUsd >= 25_000 && p.liquidityUsd <= 2_000_000 && p.scores.liquidityHealth >= 80)
    drivers.push({
      w: 0.8,
      head: "liquidity sits in the long-tail sweet spot",
      text: usd(p.liquidityUsd) + " of liquidity is deep enough to trade but small enough that flows still move price.",
    });
  drivers.sort((a, b) => b.w - a.w);

  let insightHeadline: string;
  let insightSummary: string;
  if (drivers.length === 0) {
    const cooling = p.change.h1 < -5 || buyerShare < 0.45;
    insightHeadline = cooling
      ? "$" + p.baseSymbol + " is cooling — sellers have the upper hand"
      : "$" + p.baseSymbol + " is quiet — no clear breakout driver yet";
    insightSummary = cooling
      ? "1h price " + pct(p.change.h1) + " with " + t1.sellers + " seller vs " + t1.buyers + " buyer wallets; turnover is " + fmtX(p.velocity) + " of liquidity. Watch for buyers to return before treating this as a setup."
      : "Turnover is " + fmtX(p.velocity) + " of liquidity and 1h flow is balanced (" + Math.round(buyerShare * 100) + "% buyers). Nothing unusual is happening in this pool right now.";
  } else {
    const verb = p.tier === "BREAKOUT" ? "is breaking out" : p.tier === "HEATING" ? "is heating up" : "is showing early signs";
    insightHeadline = "$" + p.baseSymbol + " " + verb + ": " + drivers[0].head + (drivers[1] ? " and " + drivers[1].head : "");
    insightSummary = drivers.slice(0, 3).map((d) => d.text).join(" ");
  }

  // ---- Risk note: the single most relevant caution
  const risks: string[] = [];
  if (p.liquidityUsd < 10_000) risks.push("Very thin liquidity (" + usd(p.liquidityUsd) + ") — even small sells can move price sharply.");
  if (fdvRatio !== null && fdvRatio > 100) risks.push("FDV is " + Math.round(fdvRatio) + "x the pool's liquidity — a thin-float setup where exits can be hard.");
  if (veryFresh) risks.push("Pool is under 6 hours old — launch volatility, check mint/freeze authority and holder concentration before trading.");
  if (p.change.h24 > 300) risks.push("Already " + pct(p.change.h24) + " in 24h — late entries carry heavy pullback risk.");
  if (t6.sells > t6.buys * 1.3) risks.push("6h flow is sell-heavy (" + t6.sells + " sells vs " + t6.buys + " buys) despite the short-term pop.");
  if (p.velocity > 40) risks.push("Turnover above 40x can indicate bot / wash activity — verify on-chain.");
  const riskNote = risks[0] ?? (p.liquidityUsd > 2_000_000 ? "Deep, established pool — lower slippage, but less long-tail upside." : "No major red flag in pool metrics — still a long-tail asset, size positions carefully.");

  const insightSnippet = drivers.length
    ? drivers[0].head.charAt(0).toUpperCase() + drivers[0].head.slice(1)
    : insightHeadline.replace(/^\$\S+ /, "").replace(/^is /, "").replace(/^./, (c) => c.toUpperCase());

  return { insightHeadline, insightSummary, riskNote, insightSnippet };
}

export function buildBriefing(pools: RadarPool[]): Briefing {
  const n = pools.length;
  if (!n)
    return { headline: "Waiting for live Solana pool data…", points: [], leadingDex: null, freshHeating: 0, avgTurnover: 0, strongestBuyer: null };

  const hot = pools.filter((p) => p.score >= 55);
  const dexCount = new Map<string, { name: string; n: number }>();
  for (const p of hot) dexCount.set(p.dexId, { name: p.dexName, n: (dexCount.get(p.dexId)?.n ?? 0) + 1 });
  const leading = [...dexCount.values()].sort((a, b) => b.n - a.n)[0] ?? null;

  const freshHeating = pools.filter((p) => p.ageHours !== null && p.ageHours < 48 && p.score >= 55).length;
  const freshTotal = pools.filter((p) => p.ageHours !== null && p.ageHours < 48).length;
  const liquid = pools.filter((p) => p.liquidityUsd >= 5000);
  const sortedVel = liquid.map((p) => p.velocity).sort((a, b) => a - b);
  const avgTurnover = liquid.length ? liquid.reduce((s, p) => s + p.velocity, 0) / liquid.length : 0;
  const medianTurnover = sortedVel.length ? sortedVel[Math.floor(sortedVel.length / 2)] : 0;

  const buyerCands = pools.filter((p) => p.txns.h1.buyers + p.txns.h1.sellers >= 40 && p.liquidityUsd >= 5000);
  const sb = buyerCands
    .map((p) => ({ p, share: p.txns.h1.buyers / (p.txns.h1.buyers + p.txns.h1.sellers) }))
    .sort((a, b) => b.share - a.share)[0];
  const strongestBuyer = sb ? { address: sb.p.address, symbol: sb.p.baseSymbol, buyerShare: sb.share } : null;

  const breakouts = pools.filter((p) => p.score >= 75).length;
  const top = pools[0];
  const greenShare = pools.filter((p) => p.change.h1 > 0).length / n;
  const mood = greenShare >= 0.6 ? "risk-on" : greenShare <= 0.4 ? "risk-off" : "mixed";

  const headline =
    (breakouts ? breakouts + " pool" + (breakouts > 1 ? "s" : "") + " in the breakout zone" : "No pool in the 75+ breakout zone yet") +
    (leading ? " · " + leading.name + " is leading the heat (" + leading.n + " of " + hot.length + " hot pools)" : "") +
    " · Solana long tail is " + mood + " (" + Math.round(greenShare * 100) + "% of pools green on 1h)";

  const points: string[] = [];
  if (top) points.push("Top signal: $" + top.baseSymbol + " (" + top.score.toFixed(0) + "/100) — " + top.insight.insightSnippet.toLowerCase() + ".");
  points.push(freshHeating + " of " + freshTotal + " fresh (<48h) pools are heating up (score 55+).");
  points.push("Avg turnover " + avgTurnover.toFixed(1) + "x liquidity per day (median " + medianTurnover.toFixed(1) + "x) across " + liquid.length + " pools with $5K+ liquidity.");
  if (strongestBuyer) points.push("Strongest buyer dominance: $" + strongestBuyer.symbol + " with " + Math.round(strongestBuyer.buyerShare * 100) + "% buyer wallets in the last hour.");

  return {
    headline,
    points,
    leadingDex: leading ? { name: leading.name, count: leading.n } : null,
    freshHeating,
    avgTurnover: Math.round(avgTurnover * 100) / 100,
    strongestBuyer,
  };
}
