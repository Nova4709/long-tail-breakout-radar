# Long-Tail Breakout Radar 📡

**Live breakout intelligence for Solana's long tail.** Every trending, freshly launched and top Solana DEX pool
(Raydium, Orca, Meteora, PumpSwap, Pump.fun and more) is pulled live from the CoinGecko Onchain / GeckoTerminal API,
scored 0–100 on volume velocity, buyer flow, multi-timeframe momentum and liquidity health — and then **explained in
plain English**, so you see *what the numbers mean*, not just the numbers.

> Built for the **Long Tail Hackathon** (Solana × CoinGecko API × Superteam) — **Analytics, Data & Media** track.

**🔴 Live Demo:** [https://long-tail-breakout-radar.vercel.app](https://long-tail-breakout-radar.vercel.app)

![Dashboard](docs/screenshots/dashboard.png)

## What it does

| Feature | What you get |
|---|---|
| **Overview (live briefing)** | A hero story written from the live data ("N pools are breaking out on Solana right now. <DEX> is leading the heat."), a score-distribution chart, KPI row and top-breakout cards, plus a summary of the market right now: how many pools are in the breakout zone, which DEX is leading the heat, how many fresh (<48h) pools are heating up, average & median turnover, and the strongest buyer-dominated pool. |
| **"Why it's breaking out" insight engine** | Every pool gets an auto-generated `insightHeadline`, `insightSummary` and `riskNote`, synthesised deterministically from real metrics — velocity ratio, buyer-wallet dominance, 5m/1h/6h/24h acceleration, pool age and liquidity depth. Shown in the inspector, as a 1-line snippet on the top breakout cards, scanner rows and map tooltips. |
| **"What changed since last refresh"** | On every refresh the client diffs the two snapshots: new pools entering the 75+ breakout zone, biggest score jump/drop, pools falling out of the zone, and pools newly on the radar. |
| **4-factor Breakout Score (0–100)** | Velocity 32% · Buyer Flow 26% · Momentum 24% · Liquidity Health 18%, with dust-pool damping and a fresh-pool discovery bonus. Tiers: Breakout (75+), Heating (55–74), Watch (35–54), Cooling. |
| **Breakout Leaderboard** | The hero view: ranked pools with real token icons, price, 5m/1h/24h %, a 24h price-path sparkline (rebuilt from the API's 24h/6h/1h/5m change fields), volume, liquidity, Vol/Liq, 1h buy flow and score bar. Sort by any column. |
| **Heat grid (venue × pool age)** | Average Breakout Score per DEX × age bucket (<6h, 6–48h, 2–14d, 14d+), with pool count and strongest token per cell. Tap a cell to filter the leaderboard. |
| **Launches (<48h)** | Every pool created in the last 48 hours as cards grouped by age (<6h, 6–48h) with liquidity, volume, wallet and buy/sell flow. |
| **Watchlist** | Star any pool; saved in your browser (localStorage), with a Watchlist-only filter. |
| **Liquidity vs. score plot** | Secondary tab: log-liquidity × score with gridlines, crosshair tooltip and collision-free labels. |
| **Filters & search** | Filter by signal tier, DEX, liquidity band and pool age; search any Solana token / pool. |
| **Pool Inspector** | 24h hourly candlestick chart with volume (OHLCV), insight + risk note, score breakdown, 5m/1h/6h/24h buy/sell + wallet flow, and **Token Safety & Fundamentals** (GT Score + sub-scores, holders, top-10 concentration, mint & freeze authority, honeypot flag, dev holding, FDV, market cap, websites & socials). |
| **Shareable Alpha Card** | A 1200×630 PNG drawn with pure HTML5 canvas — download it or copy it to the clipboard and open a pre-filled X post. Carries data attribution and the score disclaimer. |

> **Breakout Score is computed by Long-Tail Breakout Radar, not a CoinGecko field.**
> Long-Tail Breakout Radar is an independent hackathon project and is not affiliated with or endorsed by CoinGecko.

## How Coingecko API is used

All market data comes from the **CoinGecko Onchain API (GeckoTerminal)**. The app works out of the box with the free
public GeckoTerminal API, and automatically switches to the keyed CoinGecko API when a key is configured:

| Mode | Base URL | Auth header |
|---|---|---|
| No key (default) | `https://api.geckoterminal.com/api/v2` | – |
| `COINGECKO_API_PLAN=demo` | `https://api.coingecko.com/api/v3/onchain` | `x-cg-demo-api-key` |
| `COINGECKO_API_PLAN=pro` (e.g. hackathon Analyst plan) | `https://pro-api.coingecko.com/api/v3/onchain` | `x-cg-pro-api-key` |

Endpoints used (all on `network = solana`):

| Endpoint | Used for |
|---|---|
| `GET /networks/solana/trending_pools?include=base_token,quote_token,dex&page=1,2` | Trending long-tail pools for the radar |
| `GET /networks/solana/new_pools?include=base_token,quote_token,dex` | Freshly launched pools (<48h discovery) |
| `GET /networks/solana/pools?include=base_token,quote_token,dex` | Top Solana pools (baseline / context) |
| `GET /networks/solana/pools/{pool}?include=base_token,quote_token,dex` | Live pool detail in the inspector |
| `GET /networks/solana/pools/{pool}/ohlcv/hour?aggregate=1&limit=24` | 24h hourly candles (chart + Alpha Card sparkline) |
| `GET /networks/solana/tokens/{token}/info` | Token Safety: GT Score & details, holders & distribution, mint/freeze authority, honeypot flag, socials |
| `GET /networks/solana/tokens/{token}` | Fallback for token fundamentals (FDV, market cap, supply) when the pool or info call lacks them |
| `GET /search/pools?network=solana&query=…` | Token / symbol / pool search |

**Caching & resilience** (`lib/gecko.ts`): every upstream path is cached in-memory for 60s, concurrent identical
requests are de-duplicated, 429 / 5xx responses are retried with a short backoff, token-safety data is cached for 10 minutes, keyed requests fall back to the public GeckoTerminal API on failure, and a stale copy (≤15
min) is served if the upstream rate-limits. API routes also send `s-maxage=30, stale-while-revalidate=60` so Vercel's
CDN absorbs traffic. The API key is only ever read server-side and never shipped to the browser.

> **Tip for production:** the free public GeckoTerminal API is rate-limited per IP, and serverless hosts share egress IPs. Add a free CoinGecko Demo key (or the hackathon Analyst/Pro key) as `COINGECKO_API_KEY` for consistently fast inspector + token-safety loads.

**Attribution:** "On-chain data provided by [GeckoTerminal](https://www.geckoterminal.com) /
[CoinGecko API](https://www.coingecko.com/en/api)" is shown, hyperlinked, in the header, footer, desk note, leaderboard,
heat grid and Pool Inspector, and the Alpha Card PNG reads "Data: CoinGecko API / GeckoTerminal · Score by Long-Tail
Breakout Radar".

## How Solana is used

- **Real-time Solana DEX pools** — the radar scans Solana's long tail across Raydium (AMM, CLMM, CPMM, LaunchLab), Orca,
  Meteora (DLMM / DAMM), PumpSwap, Pump.fun and other Solana DEXes, merging trending, new and top pool feeds (≈80
  unique pools per scan, refreshed every 60s).
- **Solana-native velocity analytics** — 24h volume ÷ pool liquidity turnover, 1h vs 24h-pace volume acceleration, 5m
  pace, buyer vs seller **wallet** counts and buy/sell transaction ratios per window, and pool age since creation.
- **SPL token safety** — for the base SPL token of each inspected pool we surface mint authority and freeze authority
  status (revoked vs active), holder count, top-10 holder concentration, developer holding and GeckoTerminal's GT Score.
- **On-chain verification links** — every pool and token links out to Solscan and GeckoTerminal by its Solana address.

## Setup & Running Locally

Requirements: Node.js 18.18+ (Node 20+ recommended) and npm.

```bash
# 1. Install dependencies
npm install

# 2. (Optional) configure a CoinGecko API key — the app works without one
cp .env.example .env.local
#    then edit .env.local:
#    COINGECKO_API_KEY=your_key_here
#    COINGECKO_API_PLAN=demo      # or "pro"

# 3. Run the dev server
npm run dev            # http://localhost:3000

# 4. Type-check and production build
npx tsc --noEmit
npm run build && npm run start
```

`.env.example` (no real keys are committed):

```env
COINGECKO_API_KEY=
COINGECKO_API_PLAN=demo
```

**Deploying to Vercel:** import the project (framework preset: Next.js), optionally add `COINGECKO_API_KEY` /
`COINGECKO_API_PLAN` as environment variables, and deploy. No database or other services are needed.

**Project structure**

```
app/
  page.tsx                         # dashboard
  api/solana/radar/route.ts        # scored radar + briefing
  api/solana/pool/[address]/route.ts  # pool detail + OHLCV + token safety
  api/solana/search/route.ts       # search
components/                        # Briefing, Telemetry, BreakoutMap, Scanner, Inspector, Attribution, …
lib/
  gecko.ts      # CoinGecko / GeckoTerminal client (cache, de-dupe, fallback)
  score.ts      # 4-factor Breakout Score
  insight.ts    # plain-English insight engine + live briefing
  token.ts      # token safety & fundamentals
  alphaCard.ts  # canvas Alpha Card renderer
```

## Screenshots

**Desktop — KPI strip, Breakout Leaderboard with sparklines, desk note**

![Dashboard](docs/screenshots/dashboard.png)

**Heat grid — average score by venue × pool age**

![Heat grid](docs/screenshots/heatmap.png)

**Pool Inspector — "Why it's breaking out", score breakdown + disclaimer, Token Safety & Fundamentals**

![Inspector](docs/screenshots/inspector.png)

**Shareable Alpha Card (1200×630 PNG)**

![Alpha Card](docs/screenshots/alpha-card.png)

**Mobile**

<img src="docs/screenshots/mobile.png" alt="Mobile" width="320" />

## What was built from Dec 1, 2026

This is a **100% greenfield project — the entire codebase was started and built on December 13, 2026**, within the
hackathon window. Nothing was carried over from a prior project. Everything in this repository was built during the
hackathon:

- Next.js 16 App Router app, Tailwind v4 app shell (sidebar on desktop, segmented nav + drawer on mobile; Overview, Leaderboard, Launches, Heat grid, Map, Watchlist views), dark graphite default with a paper light theme toggle (IBM Plex + Instrument Serif)
- CoinGecko Onchain / GeckoTerminal client with caching, request de-duplication, key/plan support and fallback
- Original 4-factor Long-Tail Breakout Score model and tiering
- Plain-English insight engine (headline, summary, risk note) + Live Solana Long-Tail Briefing + refresh diffing
- Token Safety & Fundamentals (GT Score, holders, mint/freeze authority, socials)
- Breakout Leaderboard, venue × age heat grid, liquidity/score plot, watchlist, filters/search, Pool Inspector with OHLCV chart and flow analysis
- Canvas-rendered shareable Alpha Card with share-to-X flow
- CoinGecko API attribution & score disclaimers throughout the UI and the PNG

See the git history for the full commit log.

Built by [@Nova_lyn90](https://x.com/Nova_lyn90).

## Disclaimer

Not financial advice. Long-tail / micro-cap tokens are extremely risky and can go to zero. Insights and scores are
automated summaries of public on-chain market data and can be wrong.

## License

MIT — see [LICENSE](LICENSE).
