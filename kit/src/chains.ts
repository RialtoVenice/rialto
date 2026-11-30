/**
 * Chain constants for Rialto.
 * Robinhood Chain: Arbitrum Orbit L2, chain id 4663, gas in ETH, stablecoin USDG (Paxos Global Dollar).
 * Venice AI settles x402 credit in USDC on Base (chain id 8453).
 */
import { defineChain } from "viem";
import { base, robinhood } from "viem/chains";

export { base, robinhood };

export const ROBINHOOD_CHAIN_ID = 4663;
export const BASE_CHAIN_ID = 8453;

/** USDG (Global Dollar) on Robinhood Chain. 6 decimals. EIP-712 domain: name "Global Dollar", version "1". */
export const USDG_ADDRESS = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168" as const;
export const USDG_DECIMALS = 6;
export const USDG_EIP712 = { name: "Global Dollar", version: "1" } as const;

/** Native USDC on Base. 6 decimals. EIP-712 domain: name "USD Coin", version "2". */
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" as const;
export const USDC_DECIMALS = 6;

/** Uniswap v3 on Robinhood Chain (used for on-chain price fallback). */
export const UNISWAP_V3_QUOTER_V2 = "0x33e885ed0ec9bf04ecfb19341582aadcb4c8a9e7" as const;
export const UNISWAP_V3_FACTORY = "0x1f7d7550b1b028f7571e69a784071f0205fd2efa" as const;

export const ROBINHOOD_EXPLORER = "https://robinhoodchain.blockscout.com";
export const BASE_EXPLORER = "https://basescan.org";

export const VENICE_API = "https://api.venice.ai";
export const RELAY_API = "https://api.relay.link";
export const GECKOTERMINAL_API = "https://api.geckoterminal.com/api/v2";
export const GECKOTERMINAL_NETWORK = "robinhood";

export const RPC_ROBINHOOD = process.env.RIALTO_RPC_ROBINHOOD ?? "https://rpc.mainnet.chain.robinhood.com";
/** Public fallbacks, used after RPC_ROBINHOOD when it rate-limits or fails. */
export const RPC_ROBINHOOD_FALLBACKS = [
  "https://robinhood.drpc.org",
  "https://robinhood-rpc.publicnode.com",
  "https://robinhood.rpc.blxrbdn.com",
  "https://rpc.nodeflare.app/robinhood/public",
];
export const RPC_BASE = process.env.RIALTO_RPC_BASE ?? "https://mainnet.base.org";

/**
 * Elysium: Kinetiq's Layer 2 on Hyperliquid. Arbitrum Orbit settling to HyperEVM, chain id 99901, gas in HYPE.
 * USDC there is a bridged ERC-20 (6 decimals) without EIP-3009, so x402 payments and Venice top-ups settle in USDC on Base.
 * Chain id, RPC and the USDC address read from the chain and from Kinetiq's docs on 2026-11-30.
 */
export const ELYSIUM_CHAIN_ID = 99901;
export const RPC_ELYSIUM = process.env.RIALTO_RPC_ELYSIUM ?? "https://rpc.elysium.kinetiq.xyz";
export const ELYSIUM_EXPLORER = "https://elysium.kinetiq.xyz/explorer";
export const ELYSIUM_USDC_ADDRESS = "0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65" as const;
export const GECKOTERMINAL_ELYSIUM = "elysium";
/** The Rialto token on Elysium: ERC-20, 18 decimals, 1,000,000,000 created, live since 2026-11-30 (first transfer in block 14,032,799). */
export const RIALTO_ELYSIUM_TOKEN = "0x9B0fAE00a044Acf03dC171Fc0C7695689811ee4a" as const;
export const elysium = defineChain({
  id: ELYSIUM_CHAIN_ID,
  name: "Elysium",
  nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 },
  rpcUrls: { default: { http: [RPC_ELYSIUM] } },
  blockExplorers: { default: { name: "Elysium Explorer", url: ELYSIUM_EXPLORER } },
});
/** Native USDC on Base: EIP-712 domain used for EIP-3009 signatures. */
export const BASE_USDC_EIP712 = { name: "USD Coin", version: "2" } as const;
