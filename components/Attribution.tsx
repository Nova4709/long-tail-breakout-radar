/**
 * CoinGecko API attribution (required by the Long Tail Hackathon / CoinGecko API terms).
 * Wording is deliberately neutral: data is *provided by* the API — no endorsement implied.
 */
export const SCORE_DISCLAIMER = "Breakout Score is computed by Long-Tail Breakout Radar, not a CoinGecko field.";

export default function Attribution({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const link = "underline decoration-white/20 underline-offset-2 transition hover:text-emerald-300 hover:decoration-emerald-400/60";
  return (
    <span className={"text-[11px] text-zinc-500 " + className}>
      {compact ? "Data: " : "On-chain data provided by "}
      <a href="https://www.geckoterminal.com" target="_blank" rel="noopener noreferrer" className={link}>
        GeckoTerminal
      </a>
      {" / "}
      <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer" className={link}>
        CoinGecko API
      </a>
    </span>
  );
}
