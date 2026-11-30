/**
 * Rialto on Elysium: Kinetiq's Layer 2 on Hyperliquid (Arbitrum Orbit settling to HyperEVM, chain id 99901, gas in HYPE).
 *
 * The wallet holds USDC on Elysium. Venice settles its credit in USDC on Base, and so do x402 endpoints: USDC on
 * Elysium is a bridged ERC-20 without EIP-3009 (transferWithAuthorization reverts on chain), so it cannot carry an
 * "exact" x402 payment. Money therefore moves in two legs, both in the same wallet:
 *   1. Relay (api.relay.link) takes USDC on Elysium and fills USDC on Base. Two transactions on Elysium, approve and
 *      deposit, paid in HYPE. Non-custodial, keyless.
 *   2. On Base everything is a signature: Venice's x402 top-up and any x402 endpoint take an EIP-3009 authorization,
 *      their facilitator settles it, the wallet needs no gas there.
 * Reads talk to the public RPC; prices and the trade tape come from GeckoTerminal.
 */
import { erc20Abi, formatEther, formatUnits, isAddress, parseEther, parseUnits, type Address, type Hex } from "viem";
import { BASE_CHAIN_ID, BASE_USDC_ADDRESS, BASE_USDC_EIP712, ELYSIUM_CHAIN_ID, ELYSIUM_EXPLORER, ELYSIUM_USDC_ADDRESS, GECKOTERMINAL_API, GECKOTERMINAL_ELYSIUM, RELAY_API, RIALTO_ELYSIUM_TOKEN, USDC_DECIMALS } from "./chains.js";
import { resolveConfig } from "./config.js";
import { recordReceipt, settlementSignature, signedTodayUsdc } from "./receipts.js";
import { topUp, topUpRequirements } from "./venice.js";
import { baseClient, elysiumClient, elysiumWallet, getAccount } from "./wallet.js";
import { parsePaymentRequired, signUsdgPayment, type PaymentReceipt, type PaymentRequirement } from "./x402.js";

const DEAD = "0x000000000000000000000000000000000000dEaD" as const;
const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));

/** The token the reads default to: argument, RIALTO_ELYSIUM_TOKEN, the config file, else the Rialto token itself. */
export function resolveElysiumToken(token?: string): Address {
  const v = token ?? process.env.RIALTO_ELYSIUM_TOKEN ?? resolveConfig().elysiumToken ?? RIALTO_ELYSIUM_TOKEN;
  if (!isAddress(v)) throw new Error(`Not an EVM address: ${v}`);
  return v as Address;
}

/** HYPE and USDC on Elysium, USDC on Base, the configured token if any, and the current block. Default: this wallet. */
export async function elyStatus(address?: string) {
  const who = (address ?? getAccount().address) as Address;
  if (!isAddress(who)) throw new Error(`Not an EVM address: ${who}`);
  const ely = elysiumClient();
  const cfgToken = resolveElysiumToken();
  const [block, hype, usdc, baseUsdc, rialto] = await Promise.all([
    ely.getBlockNumber(),
    ely.getBalance({ address: who }),
    ely.readContract({ address: ELYSIUM_USDC_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [who] }),
    baseClient().readContract({ address: BASE_USDC_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [who] }).catch(() => null),
    isAddress(cfgToken)
      ? Promise.all([ely.readContract({ address: cfgToken, abi: erc20Abi, functionName: "balanceOf", args: [who] }), ely.readContract({ address: cfgToken, abi: erc20Abi, functionName: "decimals" })]).then(([b, d]) => Number(formatUnits(b, d))).catch(() => null)
      : Promise.resolve(null),
  ]);
  return {
    chain: "elysium",
    chainId: ELYSIUM_CHAIN_ID,
    address: who,
    block: Number(block),
    hype: Number(formatEther(hype)),
    usdc: Number(formatUnits(usdc, USDC_DECIMALS)),
    usdcOnBase: baseUsdc === null ? null : Number(formatUnits(baseUsdc, USDC_DECIMALS)),
    token: cfgToken,
    rialto,
    explorerUrl: `${ELYSIUM_EXPLORER}/address/${who}`,
  };
}

type GtPool = {
  attributes: { name: string; address: string; base_token_price_usd: string | null; quote_token_price_usd: string | null; fdv_usd: string | null; reserve_in_usd: string | null; volume_usd?: { h24?: string } };
  relationships: { base_token: { data: { id: string } }; quote_token: { data: { id: string } }; dex?: { data?: { id: string } } };
};

async function gecko<T>(path: string): Promise<T> {
  const res = await fetch(`${GECKOTERMINAL_API}${path}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
  if (res.status === 429) throw new Error("GeckoTerminal rate limit (30 requests per minute). Retry shortly.");
  if (!res.ok) throw new Error(`GeckoTerminal ${res.status}`);
  return (await res.json()) as T;
}

/** Pools that list the token on Elysium, deepest first, with the token's own USD price in each. */
async function elyPools(token: Address): Promise<{ pool: GtPool; priceUsd: number | null; isBase: boolean }[]> {
  const id = `${GECKOTERMINAL_ELYSIUM}_${token.toLowerCase()}`;
  // A token GeckoTerminal has not indexed yet answers 404: that is "no pool", not a failure.
  const d = await gecko<{ data: GtPool[] }>(`/networks/${GECKOTERMINAL_ELYSIUM}/tokens/${token}/pools?page=1`).catch((e) => {
    if (/ 404$/.test((e as Error).message)) return { data: [] as GtPool[] };
    throw e;
  });
  return d.data
    .map((pool) => {
      const isBase = pool.relationships.base_token.data.id === id;
      return { pool, isBase, priceUsd: num(isBase ? pool.attributes.base_token_price_usd : pool.attributes.quote_token_price_usd) };
    })
    .sort((a, b) => Number(b.pool.attributes.reserve_in_usd ?? 0) - Number(a.pool.attributes.reserve_in_usd ?? 0));
}

type DexPair = { chainId: string; dexId: string; labels?: string[]; url: string; pairAddress: string; baseToken: { address: string; symbol: string }; quoteToken: { symbol: string }; priceUsd?: string; txns?: { h1?: { buys: number; sells: number } }; volume?: { h24?: number }; liquidity?: { usd?: number } };

/** The deepest pair DexScreener lists for the token on Elysium, or null. Used while GeckoTerminal has not indexed a new pool. */
async function dexPair(token: Address): Promise<DexPair | null> {
  const res = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${token}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`DexScreener ${res.status}`);
  const d = (await res.json()) as { pairs?: DexPair[] | null };
  return (d.pairs ?? []).filter((x) => x.chainId === GECKOTERMINAL_ELYSIUM && x.baseToken.address.toLowerCase() === token.toLowerCase()).sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0))[0] ?? null;
}

/** An ERC-20 on Elysium (default: the Rialto token): identity and supply from the chain, price and deepest pool. */
export async function elyToken(tokenIn?: string) {
  const token = resolveElysiumToken(tokenIn);
  const ely = elysiumClient();
  const read = <T>(functionName: "name" | "symbol" | "decimals" | "totalSupply") => ely.readContract({ address: token, abi: erc20Abi, functionName }) as Promise<T>;
  const [name, symbol, decimals, supplyRaw] = await Promise.all([read<string>("name"), read<string>("symbol"), read<number>("decimals"), read<bigint>("totalSupply")]);
  const dead = await ely.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [DEAD] }).catch(() => 0n);
  const supply = Number(formatUnits(supplyRaw, decimals));
  const atDead = Number(formatUnits(dead, decimals));
  let market: { priceUsd: number | null; fdvUsd: number | null; liquidityUsd: number | null; volume24hUsd: number | null; pool: { name: string; address: string; dex: string } | null; lastHour?: { buys: number; sells: number }; chartUrl?: string; priceSource: "geckoterminal" | "dexscreener" | null } = { priceUsd: null, fdvUsd: null, liquidityUsd: null, volume24hUsd: null, pool: null, priceSource: null };
  try {
    const best = (await elyPools(token))[0];
    if (best) {
      const a = best.pool.attributes;
      market = { priceUsd: best.priceUsd, fdvUsd: best.priceUsd !== null ? Math.round(best.priceUsd * supply * 100) / 100 : null, liquidityUsd: num(a.reserve_in_usd), volume24hUsd: num(a.volume_usd?.h24), pool: { name: a.name, address: a.address, dex: best.pool.relationships.dex?.data?.id ?? "" }, priceSource: "geckoterminal" };
    }
  } catch {
    /* unlisted or rate limited */
  }
  if (market.priceUsd === null) {
    try {
      const dex = await dexPair(token);
      const price = num(dex?.priceUsd);
      if (dex && price !== null) market = { priceUsd: price, fdvUsd: Math.round(price * supply * 100) / 100, liquidityUsd: dex.liquidity?.usd ?? null, volume24hUsd: dex.volume?.h24 ?? null, pool: { name: `${dex.baseToken.symbol} / ${dex.quoteToken.symbol}`, address: dex.pairAddress, dex: [dex.dexId, ...(dex.labels ?? [])].join(" ") }, lastHour: dex.txns?.h1, chartUrl: dex.url, priceSource: "dexscreener" };
    } catch {
      /* no fallback price */
    }
  }
  return {
    chain: "elysium",
    token,
    name,
    symbol,
    decimals,
    supply,
    atDeadAddress: atDead,
    atDeadPct: supply > 0 ? Math.round((atDead / supply) * 10000) / 100 : 0,
    ...market,
    explorerUrl: `${ELYSIUM_EXPLORER}/token/${token}`,
  };
}

/** Recent trades of a token on its deepest Elysium pool, from GeckoTerminal: buys and sells, USD size, last hour totals. */
export async function elyTrades(tokenIn?: string, limit = 40) {
  const token = resolveElysiumToken(tokenIn);
  const best = (await elyPools(token))[0];
  if (!best) throw new Error(`GeckoTerminal does not list a pool for ${token} yet, so there is no trade tape. \`rialto ely token\` still shows price, liquidity and last-hour counts from DexScreener.`);
  const pool = best.pool.attributes.address;
  type GtTrade = { attributes: { block_timestamp: string; kind: "buy" | "sell"; volume_in_usd: string; tx_hash: string; tx_from_address: string; from_token_amount: string; to_token_amount: string; from_token_address: string; to_token_address: string; price_from_in_usd: string; price_to_in_usd: string } };
  const d = await gecko<{ data: GtTrade[] }>(`/networks/${GECKOTERMINAL_ELYSIUM}/pools/${pool}/trades?trade_volume_in_usd_greater_than=0`);
  const trades = d.data.map(({ attributes: a }) => {
    // GeckoTerminal labels kind from the pool's base token; restate it from the token's own side.
    const bought = a.to_token_address.toLowerCase() === token.toLowerCase();
    return { time: a.block_timestamp, kind: bought ? ("buy" as const) : ("sell" as const), usd: Number(a.volume_in_usd), priceUsd: Number(bought ? a.price_to_in_usd : a.price_from_in_usd), tokenAmount: Number(bought ? a.to_token_amount : a.from_token_amount), trader: a.tx_from_address, tx: a.tx_hash, explorerUrl: `${ELYSIUM_EXPLORER}/tx/${a.tx_hash}` };
  });
  const hourAgo = Date.now() - 3600_000;
  const lastHour = trades.filter((x) => Date.parse(x.time) >= hourAgo);
  const sum = (k: "buy" | "sell") => Math.round(lastHour.filter((x) => x.kind === k).reduce((a, x) => a + x.usd, 0) * 100) / 100;
  return { chain: "elysium", token, pool, label: best.pool.attributes.name, lastPriceUsd: trades[0]?.priceUsd ?? null, lastHour: { trades: lastHour.length, buys: lastHour.filter((x) => x.kind === "buy").length, sells: lastHour.filter((x) => x.kind === "sell").length, buyUsd: sum("buy"), sellUsd: sum("sell") }, trades: trades.slice(0, limit) };
}

type RelayStepItem = { status?: string; data: { from: Address; to: Address; data: Hex; value?: string | number; chainId: number; gas?: string | number }; check?: { endpoint: string; method: string } };
type RelayQuote = {
  steps: { id: string; kind: string; items: RelayStepItem[] }[];
  details?: { currencyOut?: { amount?: string; amountFormatted?: string }; timeEstimate?: number; totalImpact?: { percent?: string } };
};

async function relayQuote(amountUsdc: string, user: Address): Promise<RelayQuote> {
  const body = { user, recipient: user, originChainId: ELYSIUM_CHAIN_ID, destinationChainId: BASE_CHAIN_ID, originCurrency: ELYSIUM_USDC_ADDRESS, destinationCurrency: BASE_USDC_ADDRESS, amount: parseUnits(amountUsdc, USDC_DECIMALS).toString(), tradeType: "EXACT_INPUT" };
  const res = await fetch(`${RELAY_API}/quote/v2`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`Relay quote failed: ${res.status} ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as RelayQuote;
}

/** What `amountUsdc` USDC on Elysium lands as on Base through Relay. A quote only: nothing is signed. Default payer: this wallet. */
export async function elyQuote(amountUsdc: number, user?: string) {
  if (!Number.isFinite(amountUsdc) || amountUsdc <= 0) throw new Error("amount must be a positive number of USDC");
  const who = (user ?? getAccount().address) as Address;
  const q = await relayQuote(amountUsdc.toFixed(6), who);
  const expected = Number(q.details?.currencyOut?.amountFormatted ?? formatUnits(BigInt(q.details?.currencyOut?.amount ?? "0"), USDC_DECIMALS));
  return {
    provider: "relay",
    from: { chain: "elysium", usdc: amountUsdc },
    to: { chain: "base", usdc: expected },
    costPct: Math.round((1 - expected / amountUsdc) * 10000) / 100,
    timeEstimateSeconds: q.details?.timeEstimate ?? null,
    transactionsOnElysium: q.steps.filter((s) => s.kind === "transaction").reduce((n, s) => n + s.items.length, 0),
    quote: q,
  };
}

export type ElyBridgeResult = { provider: "relay"; hashes: Hex[]; expectedUsdc: number; status: string; requestId?: string; explorerUrls: string[] };

async function pollRelay(endpoint: string, onProgress: (msg: string) => void): Promise<string> {
  const url = endpoint.startsWith("http") ? endpoint : `${RELAY_API}${endpoint}`;
  for (let i = 0; i < 60; i++) {
    const json = (await (await fetch(url)).json().catch(() => ({}))) as { status?: string };
    const status = json.status ?? "pending";
    if (status === "success") {
      onProgress("Relay fill confirmed on Base.");
      return status;
    }
    if (status === "failure" || status === "refund") throw new Error(`Relay reported ${status} for ${url}`);
    await new Promise((r) => setTimeout(r, 2000));
  }
  return "timeout";
}

/** Move USDC from Elysium to USDC on Base for this wallet, through Relay. Needs a little HYPE on Elysium for two transactions. */
export async function elyBridge(amountUsdc: number, onProgress: (msg: string) => void = () => {}): Promise<ElyBridgeResult> {
  const account = getAccount();
  const pub = elysiumClient();
  const wallet = elysiumWallet(account);
  const want = parseUnits(amountUsdc.toFixed(6), USDC_DECIMALS);
  const [usdc, hype] = await Promise.all([pub.readContract({ address: ELYSIUM_USDC_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [account.address] }), pub.getBalance({ address: account.address })]);
  if (usdc < want) throw new Error(`Not enough USDC on Elysium: have ${formatUnits(usdc, USDC_DECIMALS)}, need ${amountUsdc}.`);
  if (hype === 0n) throw new Error("The wallet has no HYPE on Elysium for gas. Send a little HYPE first.");
  const q = await elyQuote(amountUsdc, account.address);
  onProgress(`Relay quote: ${amountUsdc} USDC on Elysium -> about ${q.to.usdc} USDC on Base in ~${q.timeEstimateSeconds ?? "?"}s (${q.costPct}% cost).`);
  const hashes: Hex[] = [];
  let requestId: string | undefined;
  let status = "submitted";
  for (const step of q.quote.steps) {
    if (step.kind !== "transaction") continue;
    for (const item of step.items) {
      const tx = item.data;
      // The quote must only ever ask this wallet to act on Elysium; anything else is refused before signing.
      if (tx.chainId !== ELYSIUM_CHAIN_ID) throw new Error(`Unexpected chain ${tx.chainId} in Relay step ${step.id}.`);
      onProgress(`Sending ${step.id} transaction on Elysium...`);
      const hash = await wallet.sendTransaction({ account, chain: wallet.chain, to: tx.to, data: tx.data, value: tx.value ? BigInt(tx.value) : 0n, gas: tx.gas ? BigInt(tx.gas) : undefined });
      hashes.push(hash);
      await pub.waitForTransactionReceipt({ hash });
      if (item.check?.endpoint) {
        const m = item.check.endpoint.match(/requestId=([^&]+)/);
        if (m) requestId = m[1];
        status = await pollRelay(item.check.endpoint, onProgress);
      }
    }
  }
  return { provider: "relay", hashes, expectedUsdc: q.to.usdc, status, requestId, explorerUrls: hashes.map((h) => `${ELYSIUM_EXPLORER}/tx/${h}`) };
}

/** Venice refuses top-ups under this amount (read live from its 402; this is the fallback). */
const VENICE_MIN_TOPUP_USD = 5;

/**
 * One shot: USDC on Elysium -> USDC on Base (Relay) -> Venice credit. This is what `rialto ely fund` runs.
 * The bridge costs a fraction of a percent, so the amount is raised when needed for the USDC landing on Base (plus
 * any already there) to reach Venice's minimum. USDC already on Base is always included in the top-up.
 */
export async function elyFund(amountUsdc: number, onProgress: (msg: string) => void = () => {}): Promise<{ bridge: ElyBridgeResult | null; usdcOnBase: number; venice: { amountCredited: number; newBalance: number; paymentId: string } }> {
  const account = getAccount();
  const base = baseClient();
  const readBase = () => base.readContract({ address: BASE_USDC_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [account.address] });
  const existing = await readBase();
  const existingUsd = Number(formatUnits(existing, USDC_DECIMALS));
  let minimum = VENICE_MIN_TOPUP_USD;
  try {
    const req = (await topUpRequirements()).accepts.find((a) => a.network === "eip155:8453" || a.network === "base");
    if (req?.amount) minimum = Number(req.amount) / 1e6;
  } catch {
    /* keep fallback */
  }
  let bridge: ElyBridgeResult | null = null;
  let amount = amountUsdc;
  if (existingUsd >= minimum && amount <= 0) {
    onProgress(`Using the ${existingUsd.toFixed(2)} USDC already on Base.`);
  } else {
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("amount must be a positive number of USDC");
    const q = await elyQuote(amount, account.address);
    if (minimum - existingUsd - q.to.usdc > 0) {
      const bumped = Math.ceil(((minimum - existingUsd) / (q.to.usdc / amount)) * 1.01 * 100) / 100;
      onProgress(`${amount} USDC would land as ${q.to.usdc} on Base, under Venice's ${minimum} USD minimum. Bridging ${bumped} instead.`);
      amount = bumped;
    }
    bridge = await elyBridge(amount, onProgress);
  }
  let onBase = existing;
  const target = existing + (bridge ? parseUnits((bridge.expectedUsdc * 0.98).toFixed(6), USDC_DECIMALS) : 0n);
  for (let i = 0; i < 30 && onBase < target; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    onBase = await readBase();
  }
  const usdcOnBase = Number(formatUnits(onBase, USDC_DECIMALS));
  const amountUsd = Math.floor(usdcOnBase * 100) / 100;
  if (amountUsd < minimum) throw new Error(`Venice needs at least ${minimum} USDC per top-up; the wallet holds ${usdcOnBase} USDC on Base. Run \`rialto ely fund\` again with a larger amount.`);
  onProgress(`USDC on Base: ${usdcOnBase}. Topping up Venice...`);
  const venice = await topUp(amountUsd, account);
  recordReceipt({ kind: "topup", url: "https://api.venice.ai/api/v1/x402/top-up", amountUsdc: amountUsd, status: 200, signature: null, ref: venice.paymentId, network: "eip155:8453", cap: null });
  onProgress(`Venice credited ${venice.amountCredited} USD. New balance: ${venice.newBalance} USD.`);
  return { bridge, usdcOnBase, venice };
}

/** Send USDC (default) or HYPE from this wallet on Elysium. Needs HYPE for gas. Irreversible. */
export async function elySend(to: string, amount: number, opts: { hype?: boolean } = {}): Promise<{ hash: Hex; asset: "USDC" | "HYPE"; amount: number; to: Address; explorerUrl: string }> {
  if (!isAddress(to)) throw new Error(`Not an EVM address: ${to}`);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("amount must be a positive number");
  const account = getAccount();
  const wallet = elysiumWallet(account);
  const hash = opts.hype
    ? await wallet.sendTransaction({ account, chain: wallet.chain, to, value: parseEther(String(amount)) })
    : await wallet.writeContract({ account, chain: wallet.chain, address: ELYSIUM_USDC_ADDRESS, abi: erc20Abi, functionName: "transfer", args: [to, parseUnits(amount.toFixed(6), USDC_DECIMALS)] });
  await elysiumClient().waitForTransactionReceipt({ hash });
  return { hash, asset: opts.hype ? "HYPE" : "USDC", amount, to, explorerUrl: `${ELYSIUM_EXPLORER}/tx/${hash}` };
}

const BASE_NETWORKS = new Set(["eip155:8453", "base", "base-mainnet"]);

export function isBaseRequirement(r: PaymentRequirement): boolean {
  return r.scheme === "exact" && BASE_NETWORKS.has(r.network) && r.asset.toLowerCase() === BASE_USDC_ADDRESS.toLowerCase();
}

export type ElyPayOptions = {
  method?: string;
  body?: string;
  headers?: Record<string, string>;
  /** Per-payment ceiling for this call; replaces config maxPaymentUsdg (the CLI's --max). */
  maxUsdc?: number;
  /** What is left on a per-tool cap for the run. It can only tighten the ceiling, never loosen it. */
  capLeftUsdc?: number;
  dryRun?: boolean;
};

/**
 * Fetch a URL and pay in USDC on Base if it answers 402 with that option (x402 "exact": an EIP-3009 authorization,
 * settled by the endpoint's facilitator, no gas for the payer). Same guards as every Rialto payer, all checked before
 * signing: HTTPS only, host allowlist, the tighter of the per-payment ceiling and the tool's cap, the daily limit.
 */
export async function payFetchBase(url: string, opts: ElyPayOptions = {}): Promise<{ response: Response; receipt?: PaymentReceipt; requirement?: PaymentRequirement; text: string }> {
  const cfg = resolveConfig();
  const target = new URL(url);
  if (target.protocol !== "https:") throw new Error("x402 payments are only made to HTTPS endpoints.");
  if (cfg.payAllowlist?.length && !cfg.payAllowlist.includes(target.hostname)) throw new Error(`Host ${target.hostname} is not in payAllowlist (${cfg.payAllowlist.join(", ")}).`);
  const init: RequestInit = { method: opts.method ?? "GET", headers: { accept: "application/json, text/plain, */*", ...(opts.headers ?? {}) }, body: opts.body };
  const first = await fetch(url, init);
  const firstText = await first.text();
  if (first.status !== 402) return { response: first, text: firstText };
  const required = parsePaymentRequired(first, firstText);
  if (!required) throw new Error(`402 from ${target.host} but no readable x402 payment requirements.`);
  const req = required.accepts.find(isBaseRequirement);
  if (!req) throw new Error(`No USDC-on-Base option offered. Endpoint accepts: ${required.accepts.map((a) => `${a.network}/${a.asset}`).join(", ") || "nothing readable"}.`);
  const amount = Number(req.amount ?? req.maxAmountRequired ?? "0") / 1e6;
  if (opts.dryRun) return { response: first, text: firstText, requirement: req };
  // Two locks, the tighter one wins: the per-payment ceiling and what is left on the tool's cap for this run.
  const perPayment = opts.maxUsdc ?? cfg.maxPaymentUsdg;
  const capLeft = opts.capLeftUsdc !== undefined ? Math.max(0, Math.round(opts.capLeftUsdc * 1e6) / 1e6) : undefined;
  const ceiling = capLeft !== undefined ? Math.min(perPayment, capLeft) : perPayment;
  if (amount > ceiling) {
    if (capLeft !== undefined && capLeft < perPayment) throw new Error(`Endpoint asks ${amount} USDC, above the ${capLeft} left on this tool's cap for the run. Not paying.`);
    throw new Error(`Endpoint asks ${amount} USDC, above the ${ceiling} ceiling. Raise maxPaymentUsdg to allow it.`);
  }
  if (cfg.dailyLimitUsd !== undefined) {
    const signed = signedTodayUsdc();
    if (signed + amount > cfg.dailyLimitUsd + 1e-9) throw new Error(`Daily limit reached: this wallet already signed ${signed} USDC of x402 payments today (UTC) and this one asks ${amount}. The limit is ${cfg.dailyLimitUsd}. Not paying. Raise dailyLimitUsd or wait for 00:00 UTC.`);
  }
  const { header } = await signUsdgPayment(req, required.x402Version ?? 1, url, getAccount(), required.resource, { chainId: BASE_CHAIN_ID, ...BASE_USDC_EIP712 });
  let paid: Response;
  try {
    paid = await fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), "PAYMENT-SIGNATURE": header, "X-PAYMENT": header } });
  } catch (e) {
    // The authorization left this machine: count it even though no answer came back, so the daily limit never undercounts.
    recordReceipt({ kind: "x402", url, amountUsdc: amount, status: 0, signature: null, payTo: req.payTo, network: req.network, cap: ceiling });
    throw e;
  }
  const text = await paid.text();
  const settlementHeader = paid.headers.get("payment-response") ?? paid.headers.get("x-payment-response");
  let settlement: unknown;
  if (settlementHeader) {
    try {
      settlement = JSON.parse(Buffer.from(settlementHeader, "base64").toString("utf8"));
    } catch {
      settlement = settlementHeader;
    }
  }
  recordReceipt({ kind: "x402", url, amountUsdc: amount, status: paid.status, signature: settlementSignature(settlement), payTo: req.payTo, network: req.network, cap: ceiling });
  return { response: paid, text, requirement: req, receipt: { url, amountUsdg: amount.toFixed(6), payTo: req.payTo, network: req.network, x402Version: required.x402Version ?? 1, status: paid.status, settlement } };
}
