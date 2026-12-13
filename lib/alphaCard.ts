import type { RadarPool } from "./types";
import { TIER_COLOR, TIER_LABEL, age, pct, price, usd } from "./format";

/**
 * Draws a 1200x630 (OG / X card size) Alpha Card with pure Canvas 2D — no html2canvas.
 * Rendered at devicePixelRatio (min 2x) so it stays crisp when downloaded.
 */
export function drawAlphaCard(canvas: HTMLCanvasElement, p: RadarPool, sparkline: number[] = []) {
  const W = 1200;
  const H = 630;
  const dpr = Math.max(2, Math.min(3, typeof window !== "undefined" ? window.devicePixelRatio || 2 : 2));
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const tierC = TIER_COLOR[p.tier];
  const SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Inter, Roboto, Arial, sans-serif';
  const MONO = 'ui-monospace, "JetBrains Mono", Menlo, Consolas, "Liberation Mono", monospace';

  // background
  ctx.fillStyle = "#07090d";
  ctx.fillRect(0, 0, W, H);
  const g1 = ctx.createRadialGradient(150, 0, 0, 150, 0, 700);
  g1.addColorStop(0, "rgba(16,185,129,0.18)");
  g1.addColorStop(1, "rgba(16,185,129,0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);
  const g2 = ctx.createRadialGradient(W, H, 0, W, H, 650);
  g2.addColorStop(0, "rgba(6,182,212,0.14)");
  g2.addColorStop(1, "rgba(6,182,212,0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  // grid
  ctx.strokeStyle = "rgba(255,255,255,0.035)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 40) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }

  // radar rings (decor, right side), clipped to the card frame
  ctx.save();
  roundRect(ctx, 24, 24, W - 48, H - 48, 28);
  ctx.clip();
  ctx.translate(1010, 210);
  for (let r = 40; r <= 200; r += 40) {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(16,185,129,${0.22 - r / 1200})`; ctx.stroke();
  }
  const sweep = ctx.createLinearGradient(0, 0, 200, -120);
  sweep.addColorStop(0, "rgba(16,185,129,0.35)");
  sweep.addColorStop(1, "rgba(16,185,129,0)");
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 200, -Math.PI / 4, -Math.PI / 4 + 0.6); ctx.closePath();
  ctx.fillStyle = sweep; ctx.fill();
  ctx.restore();

  // frame
  roundRect(ctx, 24, 24, W - 48, H - 48, 28);
  ctx.strokeStyle = "rgba(255,255,255,0.10)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // header
  ctx.fillStyle = "#10b981";
  ctx.beginPath(); ctx.arc(70, 78, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(16,185,129,0.25)";
  ctx.beginPath(); ctx.arc(70, 78, 14, 0, Math.PI * 2); ctx.fill();
  ctx.font = `700 20px ${MONO}`;
  ctx.fillStyle = "#e6edf3";
  ctx.textBaseline = "middle";
  ctx.fillText(spaced("LONG-TAIL BREAKOUT RADAR"), 96, 79);
  ctx.font = `500 17px ${SANS}`;
  ctx.fillStyle = "#71717a";
  ctx.textAlign = "right";
  ctx.fillText(`ALPHA CARD · ${new Date().toUTCString().slice(5, 22)} UTC`, W - 64, 79);
  ctx.textAlign = "left";

  // token monogram
  let hue = 0;
  for (const ch of p.baseSymbol) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
  const mg = ctx.createLinearGradient(64, 130, 160, 226);
  mg.addColorStop(0, `hsl(${hue} 70% 40%)`);
  mg.addColorStop(1, `hsl(${(hue + 60) % 360} 70% 22%)`);
  ctx.fillStyle = mg;
  ctx.beginPath(); ctx.arc(112, 178, 46, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.font = `800 30px ${MONO}`;
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.fillText(p.baseSymbol.slice(0, 2).toUpperCase(), 112, 180);
  ctx.textAlign = "left";

  // name
  ctx.font = `800 60px ${SANS}`;
  ctx.fillStyle = "#ffffff";
  const sym = "$" + p.baseSymbol.slice(0, 14);
  ctx.fillText(sym, 182, 160);
  const symW = ctx.measureText(sym).width;
  ctx.font = `500 26px ${SANS}`;
  ctx.fillStyle = "#71717a";
  ctx.fillText(`/ ${p.quoteSymbol}`, 182 + symW + 14, 166);
  ctx.font = `500 22px ${SANS}`;
  ctx.fillStyle = "#a1a1aa";
  ctx.fillText(`${truncate(p.baseName, 34)}  ·  ${p.dexName}  ·  age ${age(p.ageHours)}`, 184, 214);

  // score badge
  const bx = 64, by = 262, bw = 330, bh = 150;
  roundRect(ctx, bx, by, bw, bh, 22);
  ctx.fillStyle = hexA(tierC, 0.1); ctx.fill();
  ctx.strokeStyle = hexA(tierC, 0.55); ctx.lineWidth = 2; ctx.stroke();
  ctx.font = `600 16px ${MONO}`;
  ctx.fillStyle = hexA(tierC, 0.9);
  ctx.fillText(spaced("BREAKOUT SCORE"), bx + 26, by + 34);
  ctx.font = `800 84px ${MONO}`;
  ctx.fillStyle = tierC;
  ctx.fillText(p.score.toFixed(0), bx + 22, by + 100);
  const sw = ctx.measureText(p.score.toFixed(0)).width;
  ctx.font = `600 26px ${MONO}`;
  ctx.fillStyle = "#71717a";
  ctx.fillText("/100", bx + 30 + sw, by + 112);
  ctx.font = `800 20px ${MONO}`;
  ctx.fillStyle = tierC;
  ctx.textAlign = "right";
  ctx.fillText(TIER_LABEL[p.tier].toUpperCase(), bx + bw - 24, by + 34);
  ctx.textAlign = "left";
  // score bar
  roundRect(ctx, bx + 26, by + bh - 22, bw - 52, 6, 3); ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.fill();
  roundRect(ctx, bx + 26, by + bh - 22, ((bw - 52) * p.score) / 100, 6, 3); ctx.fillStyle = tierC; ctx.fill();

  // metric grid
  const metrics: [string, string, string?][] = [
    ["PRICE", price(p.priceUsd)],
    ["24H CHANGE", pct(p.change.h24), p.change.h24 >= 0 ? "#10b981" : "#f43f5e"],
    ["LIQUIDITY", usd(p.liquidityUsd)],
    ["24H VOLUME", usd(p.volume.h24)],
    ["VOL / LIQ VELOCITY", p.velocity.toFixed(2) + "x", "#f59e0b"],
    ["1H BUY RATIO", Math.round(p.buyRatio1h * 100) + "%", p.buyRatio1h >= 0.5 ? "#10b981" : "#f43f5e"],
  ];
  const gx = 424, gy = 262, cw = 236, ch = 72, gap = 6;
  metrics.forEach(([label, val, col], i) => {
    const cx = gx + (i % 3) * (cw + gap);
    const cy = gy + Math.floor(i / 3) * (ch + gap);
    roundRect(ctx, cx, cy, cw, ch, 14);
    ctx.fillStyle = "rgba(13,17,23,0.92)"; ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.08)"; ctx.lineWidth = 1; ctx.stroke();
    ctx.font = `600 13px ${MONO}`;
    ctx.fillStyle = "#71717a";
    ctx.fillText(label, cx + 16, cy + 22);
    ctx.font = `700 28px ${MONO}`;
    ctx.fillStyle = col ?? "#e6edf3";
    ctx.fillText(val, cx + 16, cy + 51);
  });

  // sub scores
  const subs: [string, number, string][] = [
    ["VELOCITY", p.scores.velocity, "#f59e0b"],
    ["BUYER FLOW", p.scores.buyerFlow, "#10b981"],
    ["MOMENTUM", p.scores.momentum, "#06b6d4"],
    ["LIQ HEALTH", p.scores.liquidityHealth, "#a78bfa"],
  ];
  const sy = 446;
  const segW = (W - 128 - 3 * 18) / 4;
  subs.forEach(([label, v, c], i) => {
    const sx = 64 + i * (segW + 18);
    ctx.font = `600 13px ${MONO}`;
    ctx.fillStyle = "#a1a1aa";
    ctx.fillText(label, sx, sy);
    ctx.textAlign = "right";
    ctx.fillStyle = c;
    ctx.fillText(String(v), sx + segW, sy);
    ctx.textAlign = "left";
    roundRect(ctx, sx, sy + 14, segW, 8, 4); ctx.fillStyle = "rgba(255,255,255,0.07)"; ctx.fill();
    roundRect(ctx, sx, sy + 14, Math.max(8, (segW * v) / 100), 8, 4); ctx.fillStyle = c; ctx.fill();
  });

  // sparkline
  if (sparkline.length > 1) {
    const sx0 = 64, sx1 = W - 64, sy0 = 492, sy1 = 540;
    const lo = Math.min(...sparkline), hi = Math.max(...sparkline);
    const span = hi - lo || 1;
    const col = sparkline[sparkline.length - 1] >= sparkline[0] ? "#10b981" : "#f43f5e";
    ctx.beginPath();
    sparkline.forEach((v, i) => {
      const x = sx0 + (i / (sparkline.length - 1)) * (sx1 - sx0);
      const y = sy1 - ((v - lo) / span) * (sy1 - sy0);
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    });
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.lineJoin = "round"; ctx.stroke();
    ctx.lineTo(sx1, sy1); ctx.lineTo(sx0, sy1); ctx.closePath();
    const sg = ctx.createLinearGradient(0, sy0, 0, sy1);
    sg.addColorStop(0, hexA(col, 0.25)); sg.addColorStop(1, hexA(col, 0));
    ctx.fillStyle = sg; ctx.fill();
  }

  // footer
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.beginPath(); ctx.moveTo(64, 556.5); ctx.lineTo(W - 64, 556.5); ctx.stroke();
  ctx.font = `600 15px ${MONO}`;
  ctx.fillStyle = "#a1a1aa";
  ctx.fillText("Data: CoinGecko API / GeckoTerminal · Score by Long-Tail Breakout Radar", 64, 578);
  ctx.textAlign = "right";
  ctx.fillStyle = "#52525b";
  ctx.font = `500 14px ${MONO}`;
  ctx.fillText(`pool ${p.address.slice(0, 6)}…${p.address.slice(-6)}  ·  NFA`, W - 64, 578);
  ctx.textAlign = "left";
  ctx.font = `500 12.5px ${SANS}`;
  ctx.fillStyle = "#71717a";
  ctx.fillText("Breakout Score is computed by Long-Tail Breakout Radar, not a CoinGecko field.", 64, 598);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function spaced(s: string) {
  return s.split("").join(String.fromCharCode(8202));
}

function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
