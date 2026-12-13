import "server-only";
import { onchainGet } from "./gecko";
import type { RawTokenInfo, TokenInfo } from "./types";

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const numv = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : null;
};
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/**
 * Fetches Token Safety & Fundamentals for a Solana SPL token from the CoinGecko Onchain /
 * GeckoTerminal API: "/tokens/{address}/info" (GT Score, holders, mint/freeze authority, socials)
 * and "/tokens/{address}" (FDV, market cap, supply). Every field is optional and missing data
 * never throws — the Inspector simply hides what is not available.
 */
export async function fetchTokenInfo(address: string): Promise<{ token: TokenInfo | null; warnings: string[] }> {
  const warnings: string[] = [];
  const [info, market] = await Promise.allSettled([
    onchainGet<RawTokenInfo>("/networks/solana/tokens/" + address + "/info"),
    onchainGet<RawTokenInfo>("/networks/solana/tokens/" + address),
  ]);
  const ia = info.status === "fulfilled" ? obj(info.value.data?.data?.attributes) : null;
  const ma = market.status === "fulfilled" ? obj(market.value.data?.data?.attributes) : null;
  if (!ia && !ma) {
    warnings.push("Token safety info unavailable");
    return { token: null, warnings };
  }
  const a = ia ?? {};
  const m = ma ?? {};
  const holders = obj(a.holders);
  const dist = obj(holders?.distribution_percentage);
  const details = obj(a.gt_score_details);
  const gtScoreDetails: Record<string, number> | null = details
    ? Object.fromEntries(Object.entries(details).map(([k, v]) => [k, numv(v)]).filter((e): e is [string, number] => e[1] !== null))
    : null;
  const websites = Array.isArray(a.websites) ? a.websites.filter((w): w is string => typeof w === "string" && /^https?:\/\//.test(w)).slice(0, 3) : [];
  const categories = Array.isArray(a.categories) ? a.categories.filter((c): c is string => typeof c === "string").slice(0, 4) : [];
  const desc = str(a.description);

  const token: TokenInfo = {
    address,
    name: str(a.name) ?? str(m.name),
    symbol: str(a.symbol) ?? str(m.symbol),
    imageUrl: str(a.image_url) ?? str(m.image_url),
    gtScore: numv(a.gt_score),
    gtScoreDetails: gtScoreDetails && Object.keys(gtScoreDetails).length ? gtScoreDetails : null,
    gtVerified: typeof a.gt_verified === "boolean" ? a.gt_verified : null,
    holdersCount: numv(holders?.count),
    top10HolderPct: numv(dist?.top_10),
    mintAuthority: str(a.mint_authority),
    freezeAuthority: str(a.freeze_authority),
    isHoneypot: str(a.is_honeypot),
    developerHoldingPct: numv(a.developer_holding_percentage),
    fdvUsd: numv(m.fdv_usd),
    marketCapUsd: numv(m.market_cap_usd),
    totalSupply: numv(m.normalized_total_supply),
    coingeckoCoinId: str(a.coingecko_coin_id) ?? str(m.coingecko_coin_id),
    description: desc ? (desc.length > 320 ? desc.slice(0, 317) + "…" : desc) : null,
    categories,
    websites,
    twitter: str(a.twitter_handle),
    telegram: str(a.telegram_handle),
    discord: str(a.discord_url),
  };
  if (!ia) warnings.push("Token safety details (GT Score / holders) unavailable");
  return { token, warnings };
}
