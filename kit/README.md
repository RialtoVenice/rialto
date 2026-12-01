# Rialto kit

**Venice AI agent kit on Elysium.** One wallet, on Hyperliquid's Layer 2, that pays for everything the agent uses: private Venice AI inference and x402 endpoints, both funded from the USDC it holds. No API key, no custodian, every spend capped in code before anything is signed.

The name is the bridge. In Venice, the Rialto crosses the Grand Canal. Here it crosses from a wallet on Elysium to Venice AI inference credit, inside the agent's own key.

## Install

The package is not on npm yet. Install the hosted tarball, or build from this folder.

```bash
npm i -g https://rialto.casa/downloads/rialto-kit-0.16.0.tgz
rialto ely init                  # creates the wallet in ~/.rialto/config.json (mode 600)
```

From source:

```bash
npm install
npm run build
npm link                         # or: node bin/rialto.js <command>
```

Send USDC and a little HYPE (gas) to the printed address on Elysium, then:

```bash
rialto ely status                # HYPE and USDC on Elysium, USDC on Base, Venice credit, current block
rialto ely quote 6               # what 6 USDC lands as on Base, nothing signed
rialto ely fund 6                # Elysium USDC -> Base (Relay) -> Venice credit
rialto chat "What is Elysium?"
rialto agent "What does WHYPE trade at on Elysium, and what would 20 USDC land as on Base?" -b 0.25 --cap ely_pay=0.05 --cap venice=0.10
rialto ely pay https://api.venice.ai/api/v1/x402/top-up -X POST --dry-run
rialto mcp                       # MCP server on stdio for Claude, Cursor, Hermes, OpenClaw
```

## The token

Rialto on Elysium: `0x9B0fAE00a044Acf03dC171Fc0C7695689811ee4a`. ERC-20, 18 decimals, 1,000,000,000 created, live since 2026-11-30 (first transfer in block 14,032,799). `rialto ely token` reads it from the chain. Trust only this address and the one printed on https://rialto.casa.

## How the money moves

Elysium is an Arbitrum Orbit chain that settles to HyperEVM: chain id 99901, gas in HYPE. USDC there (`0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65`) is a bridged ERC-20 without EIP-3009, so it cannot carry an x402 `exact` payment, and Venice settles its credit in USDC on Base. The kit therefore moves money in two legs, both inside the same wallet:

1. **Elysium to Base.** Relay takes USDC on Elysium and fills USDC on Base: two transactions on Elysium (approve, deposit), paid in HYPE. A quote on 2026-11-30 gave 5.97 USDC on Base for 6 on Elysium (0.5%). The kit refuses any step that is not on Elysium.
2. **On Base, signatures only.** Venice's x402 top-up and any x402 endpoint take an EIP-3009 authorization. Their facilitator settles it; the wallet needs no gas on Base.

`rialto ely fund` runs both legs. `rialto ely bridge` runs the first alone, to keep USDC on Base for x402 payments.

## Elysium commands

| Command | What it does |
|---|---|
| `rialto ely init` | Create or show the wallet. The private key never leaves the config file. |
| `rialto ely status [address]` | HYPE and USDC on Elysium, USDC on Base, current block; for this wallet, its Venice credit too. |
| `rialto ely quote <usdc>` | What USDC on Elysium lands as on Base through Relay: amount, cost, time. Nothing is signed. |
| `rialto ely bridge <usdc> --yes` | Move USDC from Elysium to Base, same wallet. |
| `rialto ely fund <usdc>` | Bridge, then top up Venice (Venice minimum: 5 on arrival; the amount is raised when the bridge cost would leave it short). |
| `rialto ely pay <url> [--dry-run] [--max <usd>]` | Fetch a URL and pay in USDC on Base if it answers 402 with that option (x402 exact scheme). |
| `rialto ely token [address]` | An ERC-20 on Elysium (default: the Rialto token): name, supply, share at the dead address, price and deepest pool. Price from GeckoTerminal, or DexScreener while a new pool is not listed there. |
| `rialto ely trades [address]` | Trade tape of the deepest pool: buys, sells, USD size, last hour totals. |
| `rialto ely holders [address] -n 20` | Holders replayed from every transfer since block 1: count, top holders, concentration. Contracts are flagged. No indexer. |
| `rialto ely burns [address]` | Every transfer to the dead or zero address: sender, amount, time, tx, total and percent of supply. |
| `rialto ely burn <amount> --yes` | Burn Rialto from this wallet: a transfer to the dead address. Irreversible. |
| `rialto ely config token <address>` | Point the token commands at another address. Default: the Rialto token. |
| `rialto ely send <to> <amount> --yes [--hype]` | Send USDC or HYPE on Elysium. Irreversible. |
| `rialto ely receipts [-n 20] [--since <date>]` | Every payment this kit signed, from the local ledger `~/.rialto/receipts.jsonl`. |

Venice and the agent:

| Command | What it does |
|---|---|
| `rialto chat "<prompt>" [--web] [-m model]` | Ask a Venice model, paid from the wallet's Venice credit. |
| `rialto agent "<goal>" -b <usd> [--cap tool=usd ...] [-s 8]` | Budgeted reference agent with Elysium tools and x402 payments. Stops on an answer, on the budget, or at step 8. |
| `rialto venice balance` / `ledger` / `models` / `search "<q>"` | Venice credit of the wallet that signs in, ledger, models, private web search. |
| `rialto mcp` | MCP server on stdio. |
| `rialto skill` | Print SKILL.md for coding agents. |
| `rialto config [key] [value]` | Read or write the config file. |

## One key, end to end

Venice keeps a prepaid ledger per wallet. The key that holds the USDC on Elysium is the key whose address receives the top-up on Base, and the key that signs in: every Venice call carries a fresh `SIGN-IN-WITH-X` header (EIP-191, random nonce, 5-minute expiry, bound to the URL being called). No second key, no API key.

## Money guards

All enforced locally, before any signature:

| Guard | Scope | Where |
|---|---|---|
| `agentBudgetUsd` (`-b`) | One `rialto agent` run: inference plus every payment, measured from Venice's `X-Balance-Remaining` header | `agent.ts` |
| `toolCaps` (`--cap tool=usd`) | One tool inside a run. `ely_pay` is refused once its cap is spent. `venice` stops inference at its cap. | `agent.ts` |
| `maxPaymentUsdg` (`--max`) | One x402 payment. A per-tool cap never loosens it: the payer applies the tighter of the two, this ceiling or what is left on the cap. | `elysium.ts` |
| `dailyLimitUsd` | Every x402 payment signed in one UTC day, across runs, the CLI and the MCP server. Checked against the receipts ledger; a payment that would cross it is refused before signing. Failed and unanswered payments count: a signature is a commitment. | `elysium.ts`, `receipts.ts` |
| `payAllowlist` | Hosts the payer may pay. HTTPS only. | `elysium.ts` |

When a tool is refused, the model receives the refusal as a normal tool result. The system prompt tells it not to retry and to finish with what it has.

Every payment the kit signs (x402 payments, Venice top-ups) is appended to `~/.rialto/receipts.jsonl` (mode 600) by the payer itself, so the CLI, the MCP server and the agent leave the same trail: time, URL, amount, HTTP status (0 when no answer came back), the settlement reference when the facilitator reports one, and the ceiling that applied. Nothing is uploaded anywhere.

## Configuration

`~/.rialto/config.json` (mode 600), or environment variables. `RIALTO_HOME` moves the folder.

| Key | Env | Default | Meaning |
|---|---|---|---|
| `privateKey` | `RIALTO_PRIVATE_KEY` | generated by `ely init` | The wallet key |
| `elysiumToken` | `RIALTO_ELYSIUM_TOKEN` | the Rialto token | Token read by default in `ely token` and `ely trades` |
| | `RIALTO_RPC_ELYSIUM` | `https://rpc.elysium.kinetiq.xyz` | Elysium RPC |
| | `RIALTO_RPC_BASE` | `https://mainnet.base.org` | Base RPC |
| `chain` | `RIALTO_CHAIN` | `elysium` | Chain the agent works on |
| `veniceApiKey` | `VENICE_API_KEY` | unset | Use an API key instead of the wallet ledger |
| `defaultModel` | `RIALTO_MODEL` | `zai-org-glm-5-2` | Venice model |
| `agentBudgetUsd` | `RIALTO_AGENT_BUDGET_USD` | `1` | Hard cap per agent run |
| `toolCaps` | | unset | Per-tool caps, e.g. `ely_pay=0.05,venice=0.03` |
| `maxPaymentUsdg` | `RIALTO_MAX_PAYMENT_USDG` | `1` | Hard cap per x402 payment |
| `dailyLimitUsd` | `RIALTO_DAILY_LIMIT_USD` | unset | Cap on x402 payments signed per UTC day; `rialto config dailyLimitUsd off` removes it |
| `payAllowlist` | | empty | Hostnames the payer may pay |

## MCP

Local, full tools, has the wallet:

```json
{ "mcpServers": { "rialto": { "command": "rialto", "args": ["mcp"] } } }
```

Elysium tools: `ely_status`, `ely_token`, `ely_trades`, `ely_holders`, `ely_burns`, `ely_burn`, `ely_quote`, `ely_pay`, `ely_bridge`, `ely_fund`, `ely_send`, `receipts`. Venice: `venice_chat`, `venice_web_search`, `venice_models`, `venice_balance`, `venice_transactions`. Agent: `rialto_agent`.

Hosted, read-only, no install: `https://rialto.casa/mcp` (Streamable HTTP, stateless).

## What is inside

| Module | Role |
|---|---|
| `elysium.ts` | Balances, token reads, trade tape, holders and burns replayed from transfer logs, Relay bridge to Base, Venice funding, x402 payer on Base with its guards |
| `receipts.ts` | Local ledger of every payment signed, and its summary |
| `venice.ts` | `SIGN-IN-WITH-X` auth, chat with tools, balance, ledger, models, web search, top-up on Base |
| `agent.ts` | Budgeted reference agent: Venice function calling, per-tool caps, tools of the active chain |
| `mcp.ts` | MCP server (stdio) exposing everything |
| `cli.ts` | The `rialto` command |
| `config.ts`, `chains.ts`, `wallet.ts`, `x402.ts` | Config file and environment, chain constants, clients, EIP-3009 signing |

## Earlier chains

The kit moved twice before Elysium and still ships those command groups unchanged: `rialto sol ...` and the first chain's top-level commands. `rialto --help` lists them. An install that only holds a key for the previous chain keeps working there; `rialto config chain` switches when both keys exist.

## What is verified, and what is not

Checked against the live chain and live APIs on 2026-11-30: chain id and RPC, the USDC contract (6 decimals, no EIP-3009), the Relay quote from Elysium to Base, balance and token reads, the trade tape, and the Base payer up to Venice's own verifier (a payment signed by an empty wallet is refused for insufficient funds, not for its format). Every guard is tested against a real 402.

Not yet run with real funds from Elysium: the two bridge transactions and the top-up that follows. The top-up leg on Base has been used with real funds since September 2026.

## Security notes

- Keys are generated locally and stored with mode 600. Nothing is uploaded anywhere.
- Ceilings, caps and the allowlist are enforced in code before any signature is produced.
- Not audited. Keep small balances in the agent wallet.

## Development

```bash
npm install
npm run build
RIALTO_HOME=/tmp/rialto-dev node bin/rialto.js ely init
```

MIT. Site: https://rialto.casa. Updates: https://x.com/RialtoVenice.
