---
name: rialto
description: Venice AI agent kit on Elysium, the Layer 2 of Hyperliquid. Use when an agent needs its own wallet on Elysium, has to fund and call Venice AI from that wallet without an API key, pay x402 endpoints in USDC under hard caps, or read a token on Elysium (supply, price, pool, trades) from the chain.
---

# Rialto

Rialto gives an agent one wallet on Elysium that pays for everything it uses:

- **Venice AI inference** paid from that wallet: `rialto ely fund <usdc>` turns USDC on Elysium into Venice credit, and every Venice call carries a fresh `SIGN-IN-WITH-X` header signed by the same key. The wallet that pays is the wallet that signs in. No API key.
- **x402 payments** in USDC on Base (`exact` scheme, an EIP-3009 signature; the endpoint's facilitator settles it and pays the gas), under a per-payment ceiling, per-tool caps, a daily limit and a host allowlist.
- **Elysium reads**: balances, any ERC-20 (name, supply, share at the dead address, price, deepest pool), the trade tape.

## How the money moves

Elysium: chain id 99901, gas in HYPE, RPC `https://rpc.elysium.kinetiq.xyz`. USDC on Elysium is `0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65` (6 decimals), a bridged token without EIP-3009. Venice and x402 endpoints settle in USDC on Base. So:

1. Relay moves USDC from Elysium to Base inside the same wallet: two transactions on Elysium (approve, deposit), paid in HYPE. About 0.5% on a 6 USDC quote taken 2026-11-30.
2. On Base everything is a signature: no gas needed there.

## Install

```bash
npm i -g https://rialto.casa/downloads/rialto-kit-0.16.0.tgz
rialto ely init              # creates the wallet in ~/.rialto/config.json (mode 600)
```

Send USDC and a little HYPE to the printed address on Elysium, then `rialto ely fund 6`.

Source: https://github.com/RialtoVenice/rialto

## Commands

| Command | What it does |
|---|---|
| `rialto ely init` | Create or show the wallet. The private key never leaves the config file. |
| `rialto ely status [address]` | HYPE and USDC on Elysium, USDC on Base, current block; for this wallet, its Venice credit too. |
| `rialto ely quote <usdc>` | What USDC on Elysium lands as on Base: amount, cost, time. Nothing is signed. |
| `rialto ely fund <usdc>` | Elysium USDC to Base, then Venice top-up (Venice minimum: 5 on arrival). Needs HYPE for gas. |
| `rialto ely bridge <usdc> --yes` | The first leg alone: keeps USDC on Base for x402 payments. |
| `rialto chat "<prompt>" [--web] [-m model]` | Ask a Venice model, paid from the wallet's Venice credit. |
| `rialto agent "<goal>" -b <usd> [--cap tool=usd] [-s 8]` | Budgeted reference agent with Elysium tools and x402 payments. Stops on an answer, on the budget, or at step 8. |
| `rialto ely pay <url> [--dry-run] [--max <usd>]` | Fetch a URL and pay in USDC on Base if it answers 402 with that option. `--dry-run` shows the requirement and signs nothing. |
| `rialto ely receipts [-n 20] [--since <date>]` | Every payment this kit signed, from `~/.rialto/receipts.jsonl`: totals, by host, signed today. |
| `rialto ely token [address]` | An ERC-20 on Elysium: name, supply, share at the dead address, price and deepest pool. |
| `rialto ely trades [address]` | Trade tape of the deepest pool, last hour totals. |
| `rialto ely holders [address] -n 20` | Holders replayed from every transfer: count, top holders, concentration. Contracts are flagged. |
| `rialto ely burns [address]` | Every transfer to the dead or zero address: sender, amount, time, tx, total and percent of supply. |
| `rialto ely burn <amount> --yes` | Burn Rialto from this wallet (transfer to the dead address). Irreversible. |
| `rialto ely config token <address>` | Point the token commands at another address. Default: the Rialto token. |
| `rialto ely send <to> <amount> --yes [--hype]` | Send USDC or HYPE on Elysium. Irreversible. |
| `rialto venice balance` / `ledger` / `models` / `search "<q>"` | Venice credit of the wallet that signs in, ledger entries, models, private web search. |
| `rialto mcp` | MCP server on stdio. |
| `rialto config [key] [value]` | `defaultModel`, `agentBudgetUsd`, `maxPaymentUsdg`, `dailyLimitUsd`, `payAllowlist`, `toolCaps`, `veniceApiKey`. |

The Rialto token on Elysium is `0x9B0fAE00a044Acf03dC171Fc0C7695689811ee4a` (ERC-20, 18 decimals, 1,000,000,000 created, live since 2026-11-30). `ely token` and `ely trades` read it by default and take any other address as argument. Trust only this address and the one printed on https://rialto.casa.

## MCP

Local, full tools, has the wallet:

```json
{ "mcpServers": { "rialto": { "command": "rialto", "args": ["mcp"] } } }
```

Hosted, read-only, no install, no wallet on the server: `https://rialto.casa/mcp` (Streamable HTTP, stateless).

Elysium tools of the local server: `ely_status`, `ely_token`, `ely_trades`, `ely_holders`, `ely_burns`, `ely_burn`, `ely_quote`, `ely_pay`, `ely_bridge`, `ely_fund`, `ely_send`, `receipts`. Venice: `venice_chat`, `venice_web_search`, `venice_models`, `venice_balance`, `venice_transactions`. Agent: `rialto_agent`.

## Guardrails an agent must respect

All enforced locally, before any signature:

- `agentBudgetUsd` (default 1, `-b`) caps one `rialto agent` run: inference measured from Venice's `X-Balance-Remaining` header plus every x402 payment the run made.
- `toolCaps` (`--cap tool=usd`) caps each tool inside a run: `ely_pay` is refused once its cap is spent, `venice` stops inference at its cap.
- `maxPaymentUsdg` (default 1, `--max`) caps one x402 payment. A per-tool cap never loosens it: the payer applies the tighter of the two, the per-payment ceiling or what is left on the cap.
- `dailyLimitUsd` (unset by default; `rialto config dailyLimitUsd 2`) caps the x402 payments signed per UTC day across every run, the CLI and the MCP server. A payment that would cross it is refused before signing.
- `payAllowlist` restricts the hosts the payer may pay. Payments go to HTTPS endpoints only, and only to an offer naming USDC on Base by its contract address.
- The bridge refuses any step that is not a transaction on Elysium.
- A refused tool answers with an error. Do not retry it: report it and finish with what you have.
- `ely_fund`, `ely_bridge`, `ely_send` and `ely_burn` move real funds. Confirm with the user before calling them.
- Every payment signed is appended to `~/.rialto/receipts.jsonl`. Read it with `rialto ely receipts` or `receipts` before and after a run that pays.
- The private key never leaves `~/.rialto/config.json` (mode 600) or `RIALTO_PRIVATE_KEY`.

## Configuration

`~/.rialto/config.json`, or environment variables. `RIALTO_HOME` moves the folder.

| Key | Env | Default |
|---|---|---|
| `privateKey` | `RIALTO_PRIVATE_KEY` | generated by `ely init` |
| `elysiumToken` | `RIALTO_ELYSIUM_TOKEN` | the Rialto token |
| | `RIALTO_RPC_ELYSIUM` | `https://rpc.elysium.kinetiq.xyz` |
| | `RIALTO_RPC_BASE` | `https://mainnet.base.org` |
| `veniceApiKey` | `VENICE_API_KEY` | unset; an API key replaces the wallet ledger |
| `defaultModel` | `RIALTO_MODEL` | `zai-org-glm-5-2` |
| `agentBudgetUsd` | `RIALTO_AGENT_BUDGET_USD` | `1` |
| `maxPaymentUsdg` | `RIALTO_MAX_PAYMENT_USDG` | `1` |
| `dailyLimitUsd` | `RIALTO_DAILY_LIMIT_USD` | unset |
| `toolCaps`, `payAllowlist` | | unset |

## Facts the code relies on

- Elysium (read from the chain and Kinetiq's docs on 2026-11-30): Arbitrum Orbit settling to HyperEVM, chain id 99901, gas in HYPE. USDC at `0xb47c…0B65` has 6 decimals and no `transferWithAuthorization`.
- Venice x402 (checked against api.venice.ai on 2026-11-30): prepaid USD ledger per wallet, top-up in USDC on Base (`eip155:8453`), minimum 5 USD, EIP-3009 authorization on `USD Coin` version `2`.
- Relay (`api.relay.link`) lists Elysium and quotes USDC to Base in two steps, approve and deposit.
- Holders and burns are replayed from the token's Transfer logs through the RPC (`eth_getLogs` from block 1; a refused range is split). A burn is a transfer to `0x…dEaD` or the zero address; sending to the dead address leaves `totalSupply` unchanged.
- Prices and the trade tape come from GeckoTerminal, network `elysium`, deepest pool by USD reserves. While GeckoTerminal has not listed a new pool, `ely token` takes price, liquidity and last-hour counts from DexScreener and says so in `priceSource`.

## Verified and not verified

Verified live: every read, the Relay quote, every guard against a real 402, and the Base payer up to Venice's verifier. Not yet run with real funds from Elysium: the two bridge transactions and the top-up that follows them.

## Earlier chains

The kit still ships the command groups of its earlier chains under their original names. `rialto --help` lists them. The project lives on Elysium now.
