# Long-Tail Breakout Radar

**Live breakout intelligence for Solana's long tail.** Every trending, freshly launched and top Solana DEX pool is
pulled live from the **CoinGecko Onchain API (GeckoTerminal)**, scored 0–100 with an original 4-factor
*Long-Tail Breakout Score*, and visualised as a terminal-style scanner, so micro-cap breakouts surface before the
timeline catches on.

> Built for the **Long Tail Hackathon** (Solana × CoinGecko API × Superteam), **Analytics track**.

Stack: Next.js 16 (App Router) · TypeScript (strict) · Tailwind CSS v4 · zero runtime UI dependencies.

## Features

| Feature | Details |
|---|---|
| **Telemetry strip** | Pools scanned, active breakouts (75+), highest Vol/Liq velocity, fresh pools (<48h) |
| **Breakout Map** | SVG scatter: liquidity (log X) × breakout score (Y), bubble size = 24h volume, colour = signal tier, hover tooltip, click-to-inspect |
| **Live Breakout Scanner** | Filter by signal tier, DEX (auto-populated), liquidity band; sort by score / velocity / 24h change / volume / newest |
| **Pool Deep-Dive Inspector** | Live 24h hourly OHLCV chart, 4-factor score breakdown, 5m/1h/6h/24h buy-vs-sell flow, GeckoTerminal and Solscan links |
| **Alpha Card generator** | Pure HTML5 `<canvas>` (no html2canvas) 1200×630 high-DPI PNG: Download, or Share on X (image is also copied to the clipboard) |
| **Universal search** | Look up any Solana token, symbol or pool address via the onchain search endpoint |
| **Auto refresh** | 60s live countdown, paused while the tab is hidden |

## The Long-Tail Breakout Score (0–100)

Original model designed for micro-cap Solana DEX pools (`lib/score.ts`):

| Factor | Weight | What it measures |
|---|---|---|
| **Velocity** | 32% | log-scaled 24h Volume / Liquidity turnover (70%) + 1h volume acceleration vs the 24h hourly average (30%) |
| **Buyer Flow** | 26% | buyer-vs-seller wallet share (1h and 6h) and 1h buy-tx share, weighted by unique-wallet participation |
| **Momentum** | 24% | multi-timeframe price drift (5m / 1h / 6h / 24h), capped and squashed through `tanh` so one god-candle can't dominate |
| **Liquidity Health** | 18% | rewards the long-tail sweet spot ($25K–$2M), ramps up from dust, penalises extreme FDV/liquidity ratios |

Adjustments: pools under $3K liquidity are dampened ×0.6; pools younger than 48h with ≥80 active wallets in the last
hour get a +4 discovery bonus.

**Tiers:** `BREAKOUT` ≥ 75 · `HEATING` 55–74 · `WATCH` 35–54 · `COOLING` < 35

## Architecture

```
app/
  page.tsx                           -> client dashboard (components/Radar.tsx)
  api/solana/radar/route.ts          -> GET merged + scored radar (trending p1-2, new, top pools)
  api/solana/pool/[address]/route.ts -> GET pool details + 24 hourly OHLCV candles
  api/solana/search/route.ts         -> GET ?q= search any Solana pool / token
lib/
  gecko.ts      -> onchain client: 60s in-memory TTL cache, in-flight de-dup, 9s timeout,
                   stale-on-error (15 min), optional CoinGecko key with GeckoTerminal fallback
  radar.ts      -> feed fan-out (Promise.allSettled), dedupe by pool address, summary + DEX mix
  score.ts      -> normalisation of JSON:API payloads + Long-Tail Breakout Score
  alphaCard.ts  -> Canvas 2D Alpha Card renderer
  types.ts      -> raw upstream types (verified against live responses) + app types
components/     -> TopBar, Telemetry, BreakoutMap, DexMix, Scanner, Inspector, PriceChart, ui
```

All upstream calls happen server-side, so browsers never hit rate limits and the API key (if any) is never exposed.
A single failing feed degrades gracefully (a warning shows in the UI) instead of crashing the page.

### Upstream endpoints used

- Base without a key: `https://api.geckoterminal.com/api/v2`
- Base with a key: `https://api.coingecko.com/api/v3/onchain` (demo) or `https://pro-api.coingecko.com/api/v3/onchain` (pro)

Endpoints:

- `/networks/solana/trending_pools?include=base_token,quote_token,dex&page=1|2`
- `/networks/solana/new_pools?include=base_token,quote_token,dex`
- `/networks/solana/pools?include=base_token,quote_token,dex`
- `/networks/solana/pools/{address}?include=base_token,quote_token,dex`
- `/networks/solana/pools/{address}/ohlcv/hour?aggregate=1&limit=24`
- `/search/pools?query={q}&network=solana&include=base_token,quote_token,dex`

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm run start
```

### Optional environment variables

| Var | Default | Notes |
|---|---|---|
| `COINGECKO_API_KEY` | _(empty)_ | If set, uses the CoinGecko Onchain API; falls back to public GeckoTerminal on any error |
| `COINGECKO_API_PLAN` | `demo` | `demo` uses `x-cg-demo-api-key` on api.coingecko.com; `pro` uses `x-cg-pro-api-key` on pro-api.coingecko.com |

Works with **zero config**: no key required.

## Deploy on Vercel

1. Push this repo to GitHub.
2. Import it in Vercel (framework auto-detected as Next.js). No env vars needed.
3. Optionally add `COINGECKO_API_KEY` (+ `COINGECKO_API_PLAN`) under Project → Settings → Environment Variables.

## Hackathon submission notes

- **Track:** Analytics
- **Theme fit:** focuses on Solana's *long tail* (micro-cap, freshly launched PumpSwap / Pump.fun / Raydium / Meteora / Orca pools) rather than majors.
- **CoinGecko API usage:** 6 onchain endpoints (trending, new, top pools, pool detail, OHLCV, search).
- **Originality:** custom 4-factor scoring model, log-liquidity breakout map, multi-timeframe flow analysis and a canvas-native shareable Alpha Card.
- **Disclaimer:** analytics only, not financial advice. Micro-caps are extremely risky.

## License

MIT
