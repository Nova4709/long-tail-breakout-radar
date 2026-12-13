export type Tier = "BREAKOUT" | "HEATING" | "WATCH" | "COOLING";
export type Frame = "m5" | "h1" | "h6" | "h24";

export interface TxnWindow {
  buys: number;
  sells: number;
  buyers: number;
  sellers: number;
}

export interface SubScores {
  velocity: number;
  buyerFlow: number;
  momentum: number;
  liquidityHealth: number;
}

export interface RadarPool {
  address: string;
  name: string;
  baseSymbol: string;
  baseName: string;
  baseAddress: string | null;
  quoteSymbol: string;
  imageUrl: string | null;
  dexId: string;
  dexName: string;
  priceUsd: number;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  liquidityUsd: number;
  createdAt: string | null;
  ageHours: number | null;
  change: Record<Frame, number>;
  volume: Record<Frame, number>;
  txns: Record<Frame, TxnWindow>;
  /** 24h volume / liquidity */
  velocity: number;
  /** 1h buy share of transactions, 0..1 */
  buyRatio1h: number;
  scores: SubScores;
  score: number;
  tier: Tier;
  sources: string[];
}

export interface RadarResponse {
  generatedAt: string;
  source: "geckoterminal" | "coingecko-demo" | "coingecko-pro";
  cached: boolean;
  network: "solana";
  summary: {
    poolsScanned: number;
    breakouts: number;
    heating: number;
    freshPools: number;
    topVelocity: { address: string; symbol: string; velocity: number } | null;
    totalVolume24h: number;
    totalLiquidity: number;
    avgScore: number;
  };
  dexDistribution: { dexId: string; dexName: string; count: number; volume24h: number }[];
  warnings: string[];
  pools: RadarPool[];
}

export interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface PoolDetailResponse {
  generatedAt: string;
  pool: RadarPool | null;
  candles: Candle[];
  warnings: string[];
}

export interface SearchResponse {
  query: string;
  pools: RadarPool[];
  warnings: string[];
}

/* ---- Raw GeckoTerminal / CoinGecko Onchain JSON:API shapes (verified against live responses) ---- */
export interface RawTxn {
  buys: number;
  sells: number;
  buyers: number;
  sellers: number;
  unique_traders?: number;
}

export interface RawPool {
  id: string;
  type: "pool";
  attributes: {
    address: string;
    name: string;
    base_token_price_usd: string | null;
    quote_token_price_usd?: string | null;
    pool_created_at: string | null;
    fdv_usd: string | null;
    market_cap_usd: string | null;
    price_change_percentage: Partial<Record<string, string | null>>;
    transactions: Partial<Record<string, RawTxn>>;
    volume_usd: Partial<Record<string, string | null>>;
    reserve_in_usd: string | null;
  };
  relationships?: {
    base_token?: { data: { id: string; type: string } | null };
    quote_token?: { data: { id: string; type: string } | null };
    dex?: { data: { id: string; type: string } | null };
  };
}

export interface RawIncluded {
  id: string;
  type: "token" | "dex" | string;
  attributes: {
    name?: string;
    symbol?: string;
    address?: string;
    image_url?: string | null;
  };
}

export interface RawPoolList {
  data: RawPool[];
  included?: RawIncluded[];
}

export interface RawPoolSingle {
  data: RawPool;
  included?: RawIncluded[];
}

export interface RawOhlcv {
  data: { attributes: { ohlcv_list: [number, number, number, number, number, number][] } };
}
