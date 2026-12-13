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
export async function fetchTokenInfo(
  address: string,
  pool?: { fdvUsd: number | null; marketCapUsd: number | null },
): Promise<{ token: TokenInfo | null; warnings: string[] }> {
  const warnings: string[] = [];
  // Token safety data changes slowly -> cache 10 min to stay well inside API rate limits.
  const [info] = await Promise.allSettled([onchainGet<RawTokenInfo>("/networks/solana/tokens/" + address + "/info", 10 * 60_000)]);
  const ia = info.status === "fulfilled" ? obj(info.value.data?.data?.attributes) : null;
  let ma: Record<string, unknown> | null = null;
  if (!ia || !pool || (pool.fdvUsd === null && pool.marketCapUsd === null)) {
    // fall back to the token market endpoint (FDV / market cap / supply)
    try {
      ma = obj((await onchainGet<RawTokenInfo>("/networks/solana/tokens/" + address, 5 * 60_000)).data?.data?.attributes);
    } catch {
      /* optional */
    }
  }
  if (!ia && !ma) {
    warnings.push("Token safety info unavailable (API rate-limited — retry in a moment)");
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
    fdvUsd: numv(m.fdv_usd) ?? pool?.fdvUsd ?? null,
    marketCapUsd: numv(m.market_cap_usd) ?? pool?.marketCapUsd ?? null,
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
