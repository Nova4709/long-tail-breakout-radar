import "server-only";

/**
 * Thin, resilient client for Solana onchain data.
 *  - No key: free public GeckoTerminal API (CoinGecko's onchain DEX data).
 *  - COINGECKO_API_KEY set: CoinGecko Onchain API (demo or pro plan), with automatic
 *    fallback to GeckoTerminal if the keyed request fails.
 * Every response is cached in-memory for 60s, concurrent identical requests are de-duplicated,
 * and a stale copy is served if the upstream fails or rate-limits.
 */

const TTL_MS = 60_000;
const STALE_MS = 15 * 60_000;
const TIMEOUT_MS = 9_000;

const GT_BASE = "https://api.geckoterminal.com/api/v2";

type Source = "geckoterminal" | "coingecko-demo" | "coingecko-pro";

interface CacheEntry {
  at: number;
  data: unknown;
  source: Source;
}

const g = globalThis as unknown as {
  __ltbrCache?: Map<string, CacheEntry>;
  __ltbrInflight?: Map<string, Promise<CacheEntry>>;
};
const cache = (g.__ltbrCache ??= new Map<string, CacheEntry>());
const inflight = (g.__ltbrInflight ??= new Map<string, Promise<CacheEntry>>());

function keyedConfig(): { base: string; header: string; key: string; source: Source } | null {
  const key = process.env.COINGECKO_API_KEY?.trim();
  if (!key) return null;
  const plan = (process.env.COINGECKO_API_PLAN || "demo").toLowerCase();
  if (plan === "pro") {
    return { base: "https://pro-api.coingecko.com/api/v3/onchain", header: "x-cg-pro-api-key", key, source: "coingecko-pro" };
  }
  return { base: "https://api.coingecko.com/api/v3/onchain", header: "x-cg-demo-api-key", key, source: "coingecko-demo" };
}

export function activeSource(): Source {
  return keyedConfig()?.source ?? "geckoterminal";
}

async function fetchJson(url: string, headers: Record<string, string>): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { accept: "application/json", ...headers },
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status} for ${url.replace(/\?.*$/, "")}`), { status: res.status });
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Retries rate-limit (429) and transient 5xx responses with a short backoff. */
async function fetchWithRetry(url: string, headers: Record<string, string>, retries = 2): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetchJson(url, headers);
    } catch (err) {
      const status = (err as { status?: number }).status ?? 0;
      const retryable = status === 429 || status >= 500 || status === 0;
      if (!retryable || attempt >= retries) throw err;
      await sleep(900 * (attempt + 1) + Math.random() * 400);
    }
  }
}

async function load(path: string): Promise<CacheEntry> {
  const keyed = keyedConfig();
  if (keyed) {
    try {
      const data = await fetchWithRetry(keyed.base + path, { [keyed.header]: keyed.key }, 1);
      return { at: Date.now(), data, source: keyed.source };
    } catch {
      // fall through to the public GeckoTerminal API
    }
  }
  const data = await fetchWithRetry(GT_BASE + path, {});
  return { at: Date.now(), data, source: "geckoterminal" };
}

/** GET an onchain API path (e.g. "/networks/solana/trending_pools?page=1") with caching + fallback. */
export async function onchainGet<T>(path: string, ttlMs = TTL_MS): Promise<{ data: T; cached: boolean; source: Source }> {
  const hit = cache.get(path);
  const now = Date.now();
  if (hit && now - hit.at < ttlMs) return { data: hit.data as T, cached: true, source: hit.source };

  let p = inflight.get(path);
  if (!p) {
    p = load(path).finally(() => inflight.delete(path));
    inflight.set(path, p);
  }
  try {
    const entry = await p;
    cache.set(path, entry);
    if (cache.size > 400) {
      for (const [k, v] of cache) if (now - v.at > STALE_MS) cache.delete(k);
    }
    return { data: entry.data as T, cached: false, source: entry.source };
  } catch (err) {
    if (hit && now - hit.at < STALE_MS) return { data: hit.data as T, cached: true, source: hit.source };
    throw err;
  }
}
