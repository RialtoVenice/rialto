import { createFileRoute } from "@tanstack/react-router";
import { requestOrigin } from "../lib/origin.server";

/** llms.txt: what an agent needs to know about Rialto in one plain-text page. */
export const Route = createFileRoute("/llms.txt")({
  server: {
    handlers: {
      GET: () => {
        const o = requestOrigin();
        const body = [
          "# Rialto",
          "",
          "> Venice AI agent kit for Elysium, the Layer 2 of Hyperliquid. One wallet on Elysium funds private Venice AI inference from its USDC and pays x402 endpoints under hard caps. CLI, local MCP server, budgeted reference agent. MIT. Independent project, not affiliated with Venice AI, Kinetiq or Hyperliquid.",
          "",
          "## Facts",
          "- Chain: Elysium mainnet, chain id 99901 (CAIP-2 eip155:99901), gas in HYPE, RPC https://rpc.elysium.kinetiq.xyz, explorer https://elysium.kinetiq.xyz/explorer. Dollar: USDC 0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65 (6 decimals, bridged, no EIP-3009).",
          "- Venice x402: prepaid USD ledger per address; top-ups in USDC on Base (eip155:8453), minimum 5. The kit funds it with `rialto ely fund <usdc>`: Relay moves USDC from Elysium to Base in the same wallet (two transactions on Elysium, paid in HYPE), then Venice's top-up takes an EIP-3009 signature on Base.",
          "- x402 payments: `rialto ely pay <url>` answers a 402 that offers USDC on Base with a signed authorization; the endpoint's facilitator settles it, no gas for the payer. Per-payment ceiling maxPaymentUsdg (dollars), per-tool caps, daily limit, optional host allowlist.",
          "- Rialto token on Elysium: 0x9B0fAE00a044Acf03dC171Fc0C7695689811ee4a (ERC-20, 18 decimals, 1,000,000,000 created, live since 2026-11-30 22:34 UTC, first transfer in block 14032799). Default of `rialto ely token` and `rialto ely trades` since kit 0.15.1. Trust only this address.",
          "- Burns: on Elysium a burn is a transfer to 0x000000000000000000000000000000000000dEaD; totalSupply stays unchanged. `rialto ely burns` and /api/ely/burns list every one from the Transfer logs.",
          "- Not yet run with real funds from Elysium: the two bridge transactions. Reads, the bridge quote, the guards and the Base payer are verified live.",
          "",
          "## Local kit",
          `- Tarball: ${o}/downloads/rialto-kit-0.16.0.tgz (npm i -g, or npx <tarball> ely init). Skill file: ${o}/downloads/SKILL.md. Source: ${o}/downloads/rialto-kit-source.zip.`,
          "- Elysium commands: ely init, ely status, ely address, ely quote, ely bridge, ely fund, ely pay, ely config token, ely token, ely trades, ely holders, ely burns, ely burn, ely send, ely receipts.",
          "- Venice sign-in: SIGN-IN-WITH-X signed by the wallet key (EIP-191, random nonce, 5-minute expiry). The wallet that pays the top-up is the wallet that spends the credit. An API key replaces it.",
          "- Per-payment ceiling and per-tool cap: the payer applies the tighter of the two before signing.",
          "- Daily limit: rialto config dailyLimitUsd 2 (off to remove). Caps x402 payments signed per UTC day across runs, CLI and MCP; checked against the receipts ledger before signing.",
          "- Payment ledger: rialto ely receipts [-n 20] [--since date]; every x402 payment and Venice top-up the kit signed, from ~/.rialto/receipts.jsonl. MCP and agent tool: receipts.",
          "- Venice commands: chat, agent [-b usd] [--cap tool=usd ...], venice balance | ledger | models | search. Also: mcp, skill, config (toolCaps).",
          "- Local MCP: npx -y <tarball> mcp. Tools: ely_status, ely_token, ely_trades, ely_holders, ely_burns, ely_burn, ely_quote, ely_pay, ely_bridge, ely_fund, ely_send, receipts, venice_chat, venice_web_search, rialto_agent.",
          "- Environment: RIALTO_RPC_ELYSIUM, RIALTO_RPC_BASE, RIALTO_ELYSIUM_TOKEN, RIALTO_PRIVATE_KEY, VENICE_API_KEY (key mode).",
          "",
          "## Hosted reads",
          `- ${o}/api/ely/chain (block, gas price, HYPE in USD), ${o}/api/ely/quote?amount=6 (USDC on Elysium to Base, live), ${o}/api/ely/wallet/<address>, ${o}/api/ely/token (default: the Rialto token; ?token=<address> for another), ${o}/api/ely/holders, ${o}/api/ely/burns, ${o}/api/ely/trades.`,
          "",
          "## Pages",
          `- ${o}/ home, ${o}/docs, ${o}/live, ${o}/explore, ${o}/playground`,
          "- Source (MIT): https://github.com/RialtoVenice/rialto",
          "- X: https://x.com/RialtoVenice",
          "",
        ].join("\n");
        return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300", "access-control-allow-origin": "*" } });
      },
    },
  },
});
