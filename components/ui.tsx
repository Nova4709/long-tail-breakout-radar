import { TIER_COLOR, TIER_LABEL } from "@/lib/format";
import type { Tier } from "@/lib/types";

export function TierPill({ tier, score, size = "sm" }: { tier: Tier; score?: number; size?: "sm" | "lg" }) {
  const c = TIER_COLOR[tier];
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-md border font-mono tabular-nums font-semibold " +
        (size === "lg" ? "px-2.5 py-1 text-sm" : "px-1.5 py-0.5 text-[11px]")
      }
      style={{ color: c, borderColor: c + "55", background: c + "14" }}
    >
      {score !== undefined && <span>{score.toFixed(0)}</span>}
      <span className="uppercase tracking-wide opacity-90">{TIER_LABEL[tier]}</span>
    </span>
  );
}

export function Change({ v, className = "" }: { v: number; className?: string }) {
  const color = v > 0 ? "text-emerald-400" : v < 0 ? "text-rose-400" : "text-zinc-400";
  const sign = v > 0 ? "+" : "";
  const txt = Math.abs(v) >= 1000 ? sign + (v / 1000).toFixed(1) + "K%" : sign + v.toFixed(1) + "%";
  return <span className={"font-mono tabular-nums " + color + " " + className}>{txt}</span>;
}

export function FlowBar({ buys, sells, height = 6 }: { buys: number; sells: number; height?: number }) {
  const total = buys + sells;
  const b = total ? (buys / total) * 100 : 50;
  return (
    <div className="flex w-full overflow-hidden rounded-full bg-white/5" style={{ height }}>
      <div className="bg-emerald-500/80" style={{ width: b + "%" }} />
      <div className="bg-rose-500/70" style={{ width: 100 - b + "%" }} />
    </div>
  );
}

export function TokenAvatar({ symbol, url, size = 28 }: { symbol: string; url: string | null; size?: number }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={url}
        alt={symbol}
        width={size}
        height={size}
        loading="lazy"
        className="shrink-0 rounded-full border border-white/10 bg-white/5 object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  let h = 0;
  for (const ch of symbol) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full border border-white/10 font-mono text-[10px] font-bold text-white/90"
      style={{ width: size, height: size, background: `linear-gradient(135deg, hsl(${h} 70% 35%), hsl(${(h + 60) % 360} 70% 22%))` }}
    >
      {symbol.slice(0, 2).toUpperCase()}
    </div>
  );
}
