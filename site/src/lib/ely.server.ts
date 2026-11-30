/**
 * Rialto on Elysium, server side: the chain, any wallet's balances, the bridge quote to Base, and the token once its
 * address is published (identity and supply from the chain, price and the trade tape from GeckoTerminal).
 * Elysium is Kinetiq's Layer 2 on Hyperliquid: chain id 99901, gas in HYPE. One public RPC (RIALTO_RPC_ELYSIUM to
 * override). Results are cached in memory for a few seconds so the public endpoints are barely touched.
 */
import { createPublicClient, defineChain, erc20Abi, formatEther, formatUnits, http, isAddress, type Address } from "viem";
import { ELYSIUM_TOKEN } from "./site";

export const ELYSIUM_CHAIN_ID = 99901;
export const ELYSIUM_EXPLORER = "https://elysium.kinetiq.xyz/explorer";
export const ELYSIUM_USDC = "0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65" as const;
export const ELYSIUM_WHYPE = "0xbA876237B0F021A6c6D852d6c26E107997cC5E81" as const;
const BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const DEAD = "0x000000000000000000000000000000000000dEaD" as const;
const GECKO = "https://api.geckoterminal.com/api/v2";
const NET = "elysium";

// Read inside the function: environment variables are not resolved at module load on the host.
const rpcUrl = () => process.env.RIALTO_RPC_ELYSIUM ?? "https://rpc.elysium.kinetiq.xyz";
const client = () => {
  const url = rpcUrl();
  const chain = defineChain({ id: ELYSIUM_CHAIN_ID, name: "Elysium", nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 }, rpcUrls: { default: { http: [url] } } });
  return createPublicClient({ chain, transport: http(url, { timeout: 10_000, retryCount: 1 }) });
};

/** The Rialto token on Elysium: argument, RIALTO_ELYSIUM_TOKEN, or the address in site.ts. Empty until it is published. */
export function resolveToken(token?: string | null): Address {
  const v = token || process.env.RIALTO_ELYSIUM_TOKEN || ELYSIUM_TOKEN;
  if (!v) throw new Error("The Rialto token on Elysium is not published yet. Pass ?token=<address> to read another token.");
  if (!isAddress(v)) throw new Error(`Not an EVM address: ${v}`);
  return v as Address;
}
export const publishedToken = (): string | null => process.env.RIALTO_ELYSIUM_TOKEN || ELYSIUM_TOKEN || null;

const CACHE = new Map<string, { at: number; value: unknown; inflight?: Promise<unknown> }>();
async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  if (hit?.inflight) return hit.inflight as Promise<T>;
  const inflight = fn()
    .then((value) => {
      CACHE.set(key, { at: Date.now(), value });
      return value;
    })
    .catch((e) => {
      CACHE.delete(key);
      throw e;
    });
  CACHE.set(key, { at: hit?.at ?? 0, value: hit?.value, inflight });
  return inflight;
}

const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));
async function gecko<T>(path: string): Promise<T> {
  const res = await fetch(`${GECKO}${path}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
  if (res.status === 429) throw new Error("GeckoTerminal rate limit (30 requests per minute). Retry shortly.");
  if (!res.ok) throw new Error(`GeckoTerminal ${res.status}`);
  return (await res.json()) as T;
}

/** Latest block, its time, the gas price, and HYPE in USD (from the deepest WHYPE pool on Elysium). */
export function elyChain() {
  return cached("chain", 8_000, async () => {
    const c = client();
    const [block, gasPrice, hypePriceUsd] = await Promise.all([
      c.getBlock({ blockTag: "latest" }),
      c.getGasPrice(),
      cached("hype", 60_000, async () => {
        const d = await gecko<{ data: { attributes: { token_prices: Record<string, string> } } }>(`/simple/networks/${NET}/token_price/${ELYSIUM_WHYPE.toLowerCase()}`);
        return num(d.data.attributes.token_prices[ELYSIUM_WHYPE.toLowerCase()]);
      }).catch(() => null),
    ]);
    return { chain: "elysium", chainId: ELYSIUM_CHAIN_ID, block: Number(block.number), blockTime: Number(block.timestamp), gasPriceGwei: Number(formatUnits(gasPrice, 9)), hypePriceUsd, rpc: new URL(rpcUrl()).host, explorer: ELYSIUM_EXPLORER, fetchedAt: new Date().toISOString() };
  });
}

/** HYPE and USDC of any address on Elysium, and its Rialto balance once the token is published. */
export async function elyWallet(address: string) {
  if (!isAddress(address)) throw new Error("Paste an EVM address: 0x followed by 40 hex characters.");
  const c = client();
  const token = publishedToken();
  const [hype, usdc, rialto] = await Promise.all([
    c.getBalance({ address }),
    c.readContract({ address: ELYSIUM_USDC, abi: erc20Abi, functionName: "balanceOf", args: [address] }),
    token && isAddress(token)
      ? Promise.all([c.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [address] }), c.readContract({ address: token, abi: erc20Abi, functionName: "decimals" })]).then(([b, d]) => Number(formatUnits(b, d))).catch(() => null)
      : Promise.resolve(null),
  ]);
  return { chain: "elysium", address, hype: Number(formatEther(hype)), usdc: Number(formatUnits(usdc, 6)), rialto, token, explorerUrl: `${ELYSIUM_EXPLORER}/address/${address}`, fetchedAt: new Date().toISOString() };
}

type GtPool = {
  attributes: { name: string; address: string; base_token_price_usd: string | null; quote_token_price_usd: string | null; reserve_in_usd: string | null; volume_usd?: { h24?: string }; price_change_percentage?: { h24?: string } };
  relationships: { base_token: { data: { id: string } }; quote_token: { data: { id: string } }; dex?: { data?: { id: string } } };
};

/** Pools that list the token on Elysium, deepest first, with the token's own USD price in each. */
function pools(token: Address) {
  return cached(`pools:${token.toLowerCase()}`, 30_000, async () => {
    const id = `${NET}_${token.toLowerCase()}`;
    const d = await gecko<{ data: GtPool[] }>(`/networks/${NET}/tokens/${token}/pools?page=1`);
    return d.data
      .map((pool) => {
        const isBase = pool.relationships.base_token.data.id === id;
        return { pool, isBase, priceUsd: num(isBase ? pool.attributes.base_token_price_usd : pool.attributes.quote_token_price_usd) };
      })
      .sort((a, b) => Number(b.pool.attributes.reserve_in_usd ?? 0) - Number(a.pool.attributes.reserve_in_usd ?? 0));
  });
}

/** An ERC-20 on Elysium (default: the published Rialto token): identity and supply from the chain, price and deepest pool. */
export function elyTokenStats(tokenIn?: string | null) {
  const token = resolveToken(tokenIn);
  return cached(`stats:${token.toLowerCase()}`, 30_000, async () => {
    const c = client();
    const [name, symbol, decimals, supplyRaw, deadRaw] = await Promise.all([
      c.readContract({ address: token, abi: erc20Abi, functionName: "name" }),
      c.readContract({ address: token, abi: erc20Abi, functionName: "symbol" }),
      c.readContract({ address: token, abi: erc20Abi, functionName: "decimals" }),
      c.readContract({ address: token, abi: erc20Abi, functionName: "totalSupply" }),
      c.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [DEAD] }).catch(() => 0n),
    ]);
    const supply = Number(formatUnits(supplyRaw, decimals));
    const atDead = Number(formatUnits(deadRaw, decimals));
    const list = await pools(token).catch(() => []);
    const best = list[0];
    const a = best?.pool.attributes;
    // GeckoTerminal states the 24h change for the pool's base token; only report it when that is this token.
    const change = best?.isBase ? num(a?.price_change_percentage?.h24) : null;
    return {
      chain: "elysium",
      token,
      name,
      symbol,
      decimals,
      supply,
      atDeadAddress: atDead,
      atDeadPct: supply > 0 ? Math.round((atDead / supply) * 10000) / 100 : 0,
      priceUsd: best?.priceUsd ?? null,
      change24hPct: change,
      fdvUsd: best?.priceUsd != null ? Math.round(best.priceUsd * supply * 100) / 100 : null,
      liquidityUsd: num(a?.reserve_in_usd),
      volume24hUsd: num(a?.volume_usd?.h24),
      pool: a ? { name: a.name, address: a.address, dex: best!.pool.relationships.dex?.data?.id ?? "" } : null,
      pools: list.length,
      explorerUrl: `${ELYSIUM_EXPLORER}/token/${token}`,
      fetchedAt: new Date().toISOString(),
    };
  });
}

/** Recent trades of a token on its deepest Elysium pool: buys and sells from the token's side, USD size, last hour totals. */
export function elyTrades(tokenIn?: string | null, limit = 40) {
  const token = resolveToken(tokenIn);
  const rows = Math.min(Math.max(1, Number.isFinite(limit) ? limit : 40), 100);
  return cached(`trades:${token.toLowerCase()}`, 15_000, async () => {
    const best = (await pools(token))[0];
    if (!best) throw new Error(`No pool lists ${token} on GeckoTerminal yet.`);
    const pool = best.pool.attributes.address;
    type GtTrade = { attributes: { block_timestamp: string; volume_in_usd: string; tx_hash: string; tx_from_address: string; from_token_amount: string; to_token_amount: string; to_token_address: string; price_from_in_usd: string; price_to_in_usd: string } };
    const d = await gecko<{ data: GtTrade[] }>(`/networks/${NET}/pools/${pool}/trades?trade_volume_in_usd_greater_than=0`);
    const trades = d.data.map(({ attributes: a }) => {
      const bought = a.to_token_address.toLowerCase() === token.toLowerCase();
      return { time: a.block_timestamp, kind: bought ? ("buy" as const) : ("sell" as const), usd: Number(a.volume_in_usd), priceUsd: Number(bought ? a.price_to_in_usd : a.price_from_in_usd), tokenAmount: Number(bought ? a.to_token_amount : a.from_token_amount), trader: a.tx_from_address, tx: a.tx_hash, explorerUrl: `${ELYSIUM_EXPLORER}/tx/${a.tx_hash}` };
    });
    const hourAgo = Date.now() - 3600_000;
    const lastHour = trades.filter((x) => Date.parse(x.time) >= hourAgo);
    const sum = (k: "buy" | "sell") => Math.round(lastHour.filter((x) => x.kind === k).reduce((s, x) => s + x.usd, 0) * 100) / 100;
    return { chain: "elysium", token, pool, label: best.pool.attributes.name, lastPriceUsd: trades[0]?.priceUsd ?? null, lastHour: { trades: lastHour.length, buys: lastHour.filter((x) => x.kind === "buy").length, sells: lastHour.filter((x) => x.kind === "sell").length, buyUsd: sum("buy"), sellUsd: sum("sell") }, trades, fetchedAt: new Date().toISOString() };
  }).then((r) => ({ ...r, trades: r.trades.slice(0, rows) }));
}

/** What USDC on Elysium lands as on Base through Relay, right now. A quote for a neutral address: nothing is signed. */
export function elyQuote(amountUsdc = 6) {
  const amount = Math.min(Math.max(1, Number.isFinite(amountUsdc) ? amountUsdc : 6), 10_000);
  return cached(`quote:${amount}`, 60_000, async () => {
    const res = await fetch("https://api.relay.link/quote/v2", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ user: DEAD, recipient: DEAD, originChainId: ELYSIUM_CHAIN_ID, destinationChainId: 8453, originCurrency: ELYSIUM_USDC, destinationCurrency: BASE_USDC, amount: String(Math.round(amount * 1e6)), tradeType: "EXACT_INPUT" }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Relay quote failed: ${res.status}`);
    const q = (await res.json()) as { steps?: { kind: string; items: unknown[] }[]; details?: { currencyOut?: { amountFormatted?: string }; timeEstimate?: number } };
    const out = Number(q.details?.currencyOut?.amountFormatted ?? NaN);
    if (!Number.isFinite(out)) throw new Error("Relay returned no amount.");
    return { provider: "relay", from: { chain: "elysium", usdc: amount }, to: { chain: "base", usdc: out }, costPct: Math.round((1 - out / amount) * 10000) / 100, timeEstimateSeconds: q.details?.timeEstimate ?? null, transactionsOnElysium: (q.steps ?? []).filter((s) => s.kind === "transaction").reduce((n, s) => n + s.items.length, 0), fetchedAt: new Date().toISOString() };
  });
}
