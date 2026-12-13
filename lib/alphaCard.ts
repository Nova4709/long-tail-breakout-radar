import type { RadarPool } from "./types";
import { TIER_LABEL, age, pct, price, usd } from "./format";

/**
 * Draws a 1200x630 (OG / X card size) Alpha Card with pure Canvas 2D — "research note" styling.
 * Rendered at devicePixelRatio (min 2x) so it stays crisp when downloaded.
 */
export function drawAlphaCard(canvas: HTMLCanvasElement, p: RadarPool, sparkline: number[] = [], theme: "dark" | "light" = "light") {
  render(canvas, p, sparkline, theme);
  if (typeof document !== "undefined" && document.fonts?.ready) document.fonts.ready.then(() => render(canvas, p, sparkline, theme)).catch(() => {});
}

function fam(varName: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return v ? v + ", " + fallback : fallback;
}

const PAL = {
  light: { bg: "#f4f2ec", mast: "#15171c", mastFg: "#f4f2ec", ink: "#15171c", mute: "#6a6f78", faint: "#9b9fa7", line: "#e2ded4", track: "#e6e2d8", up: "#0b8f55", down: "#d1342b", acc: "#e4572e", tiers: { BREAKOUT: "#e4572e", HEATING: "#b7790f", WATCH: "#2f4fc4", COOLING: "#8c9099" }, monoBg: ["#1f2a44", "#3b2f2a", "#24403a", "#41304a", "#2d3a4d", "#4a3a22", "#203a4a", "#3d2b33"] },
  dark: { bg: "#0e0f12", mast: "#1a1d24", mastFg: "#f2efe8", ink: "#f2efe8", mute: "#8c909b", faint: "#5d6270", line: "#2b2f3a", track: "#262a33", up: "#34c38a", down: "#f2594f", acc: "#ec6338", tiers: { BREAKOUT: "#ec6338", HEATING: "#dba740", WATCH: "#7b97ff", COOLING: "#6d7280" }, monoBg: ["#27324f", "#4a3a33", "#2c4a43", "#4d3a58", "#34455e", "#58472a", "#27465a", "#4c3640"] },
};

function render(canvas: HTMLCanvasElement, p: RadarPool, sparkline: number[], theme: "dark" | "light") {
  const C = PAL[theme];
  const W = 1200;
  const H = 630;
  const dpr = Math.max(2, Math.min(3, typeof window !== "undefined" ? window.devicePixelRatio || 2 : 2));
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const SANS = fam("--font-plex-sans", '"IBM Plex Sans", ui-sans-serif, system-ui, Arial, sans-serif');
  const MONO = fam("--font-plex-mono", '"IBM Plex Mono", ui-monospace, Menlo, monospace');
  const SERIF = fam("--font-display", 'Georgia, "Times New Roman", serif');
  const INK = C.ink, MUTE = C.mute, FAINT = C.faint, LINE = C.line, PAPER = C.bg;
  const UPC = C.up, DNC = C.down;
  const tierC = C.tiers[p.tier];

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";

  // masthead band
  ctx.fillStyle = C.mast;
  ctx.fillRect(0, 0, W, 64);
  // logo mark
  ctx.fillStyle = C.mastFg;
  ctx.fillRect(48, 20, 5, 24);
  ctx.globalAlpha = 0.8; ctx.fillRect(57, 29, 5, 15);
  ctx.globalAlpha = 0.6; ctx.fillRect(66, 35, 5, 9);
  ctx.globalAlpha = 1; ctx.fillStyle = C.acc; ctx.fillRect(75, 14, 5, 30);
  ctx.fillStyle = C.mastFg;
  ctx.font = `400 30px ${SERIF}`;
  ctx.fillText("Long-Tail", 96, 43);
  const lw = ctx.measureText("Long-Tail").width;
  ctx.font = `500 18px ${SANS}`;
  ctx.fillStyle = "#c9c5bb";
  ctx.fillText("Breakout Radar · Solana", 96 + lw + 10, 42);
  ctx.textAlign = "right";
  ctx.font = `500 15px ${MONO}`;
  ctx.fillStyle = "#c9c5bb";
  ctx.fillText(new Date().toUTCString().slice(5, 22) + " UTC", W - 48, 40);
  ctx.textAlign = "left";

  // token monogram (square-ish)
  let hh = 0;
  for (const ch of p.baseSymbol) hh = (hh * 31 + ch.charCodeAt(0)) >>> 0;
  const bgs = C.monoBg;
  ctx.fillStyle = bgs[hh % bgs.length];
  ctx.beginPath(); ctx.arc(88, 138, 40, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = `600 28px ${SANS}`;
  ctx.textAlign = "center";
  ctx.fillText(p.baseSymbol.replace(/[^a-z0-9]/gi, "").slice(0, 2).toUpperCase() || "?", 88, 148);
  ctx.textAlign = "left";

  // headline
  ctx.fillStyle = INK;
  ctx.font = `400 76px ${SERIF}`;
  const sym = "$" + p.baseSymbol.slice(0, 12);
  ctx.fillText(sym, 148, 162);
  const sw = ctx.measureText(sym).width;
  ctx.font = `400 26px ${SANS}`;
  ctx.fillStyle = FAINT;
  ctx.fillText("/ " + p.quoteSymbol, 148 + sw + 14, 160);
  ctx.font = `400 20px ${SANS}`;
  ctx.fillStyle = MUTE;
  ctx.fillText(`${truncate(p.baseName, 30)} · ${p.dexName} · pool age ${age(p.ageHours)}`, 150, 196);

  // score block (right)
  ctx.textAlign = "right";
  ctx.font = `500 16px ${SANS}`;
  ctx.fillStyle = MUTE;
  ctx.fillText("Breakout Score", W - 48, 104);
  ctx.font = `600 96px ${MONO}`;
  ctx.fillStyle = tierC;
  ctx.fillText(p.score.toFixed(0), W - 104, 190);
  ctx.font = `500 26px ${MONO}`;
  ctx.fillStyle = FAINT;
  ctx.fillText("/100", W - 48, 190);
  ctx.font = `600 17px ${SANS}`;
  ctx.fillStyle = tierC;
  ctx.fillText(TIER_LABEL[p.tier], W - 48, 218);
  ctx.textAlign = "left";

  // insight line
  ctx.strokeStyle = LINE; ctx.lineWidth = 1;
  hline(ctx, 48, W - 48, 240.5);
  ctx.fillStyle = tierC;
  ctx.fillRect(48, 258, 4, 46);
  ctx.font = `italic 400 30px ${SERIF}`;
  ctx.fillStyle = INK;
  ctx.fillText(truncateW(ctx, p.insight.insightHeadline, W - 140), 66, 290);

  // metric table
  const metrics: [string, string, string?][] = [
    ["Price", price(p.priceUsd)],
    ["24h change", pct(p.change.h24), p.change.h24 >= 0 ? UPC : DNC],
    ["Liquidity", usd(p.liquidityUsd)],
    ["24h volume", usd(p.volume.h24)],
    ["Vol / Liq", p.velocity.toFixed(2) + "×"],
    ["1h buy ratio", Math.round(p.buyRatio1h * 100) + "%", p.buyRatio1h >= 0.5 ? UPC : DNC],
  ];
  const ty = 330, cw = (W - 96) / 6;
  hline(ctx, 48, W - 48, ty + 0.5);
  hline(ctx, 48, W - 48, ty + 90.5);
  metrics.forEach(([l, v, c], i) => {
    const x = 48 + i * cw;
    if (i) { ctx.beginPath(); ctx.moveTo(x + 0.5, ty); ctx.lineTo(x + 0.5, ty + 90); ctx.stroke(); }
    ctx.font = `500 15px ${SANS}`;
    ctx.fillStyle = MUTE;
    ctx.fillText(l, x + 16, ty + 32);
    ctx.font = `600 28px ${MONO}`;
    ctx.fillStyle = c ?? INK;
    ctx.fillText(v, x + 16, ty + 70);
  });

  // factor bars (left) + sparkline (right)
  const subs: [string, number][] = [
    ["Velocity", p.scores.velocity],
    ["Buyer flow", p.scores.buyerFlow],
    ["Momentum", p.scores.momentum],
    ["Liquidity health", p.scores.liquidityHealth],
  ];
  subs.forEach(([l, v], i) => {
    const y = 456 + i * 26;
    ctx.font = `500 15px ${SANS}`;
    ctx.fillStyle = MUTE;
    ctx.fillText(l, 48, y);
    ctx.fillStyle = C.track;
    ctx.fillRect(196, y - 10, 300, 8);
    ctx.fillStyle = INK;
    ctx.fillRect(196, y - 10, (300 * v) / 100, 8);
    ctx.font = `600 15px ${MONO}`;
    ctx.textAlign = "right";
    ctx.fillText(String(v), 548, y);
    ctx.textAlign = "left";
  });
  ctx.font = `500 13px ${SANS}`;
  ctx.fillStyle = FAINT;
  ctx.fillText("24h price, hourly", 600, 438);
  if (sparkline.length > 1) {
    const x0 = 600, x1 = W - 48, y0 = 450, y1 = 540;
    const lo = Math.min(...sparkline), hi = Math.max(...sparkline);
    const span = hi - lo || 1;
    const col = sparkline[sparkline.length - 1] >= sparkline[0] ? UPC : DNC;
    ctx.setLineDash([3, 4]);
    hline(ctx, x0, x1, y1 - ((sparkline[0] - lo) / span) * (y1 - y0));
    ctx.setLineDash([]);
    ctx.beginPath();
    sparkline.forEach((v, i) => {
      const x = x0 + (i / (sparkline.length - 1)) * (x1 - x0);
      const y = y1 - ((v - lo) / span) * (y1 - y0);
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    });
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.lineJoin = "round"; ctx.stroke();
    ctx.strokeStyle = LINE; ctx.lineWidth = 1;
  }

  // footer
  hline(ctx, 48, W - 48, 568.5);
  ctx.font = `500 14px ${SANS}`;
  ctx.fillStyle = MUTE;
  ctx.fillText("Data: CoinGecko API / GeckoTerminal · Breakout Score is computed by Long-Tail Breakout Radar, not a CoinGecko field.", 48, 594);
  ctx.font = `500 13px ${MONO}`;
  ctx.fillStyle = FAINT;
  ctx.fillText(`pool ${p.address.slice(0, 6)}…${p.address.slice(-6)}`, 48, 614);
  ctx.textAlign = "right";
  ctx.fillText("Not financial advice · @Nova_lyn90", W - 48, 614);
  ctx.textAlign = "left";
}

function hline(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number) {
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
}

function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

function truncateW(ctx: CanvasRenderingContext2D, s: string, w: number) {
  if (ctx.measureText(s).width <= w) return s;
  let t = s;
  while (t.length > 4 && ctx.measureText(t + "…").width > w) t = t.slice(0, -1);
  return t + "…";
}
