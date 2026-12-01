import { createFileRoute, Link } from "@tanstack/react-router";
import { CopyCommand } from "../components/copy-command";
import { GITHUB_URL, PRIMARY_ORIGIN, X_URL } from "../lib/site";

export const Route = createFileRoute("/docs")({
  head: () => ({
    meta: [
      { title: "Rialto docs" },
      { name: "description", content: "Install, fund and run Rialto on Elysium: commands, configuration, MCP setup, guardrails." },
    ],
    links: [{ rel: "canonical", href: `${PRIMARY_ORIGIN}/docs` }],
  }),
  component: Docs,
});

const TARBALL = `${PRIMARY_ORIGIN}/downloads/rialto-kit-0.16.0.tgz`;

const COMMANDS: [string, string][] = [
  ["rialto ely init", "Create the wallet (or show it). The private key stays in ~/.rialto/config.json, mode 600."],
  ["rialto ely status [address]", "HYPE and USDC on Elysium, USDC on Base, current block. For this wallet, its Venice credit too."],
  ["rialto ely address", "Print this wallet's address, to fund it."],
  ["rialto ely quote <usdc>", "What USDC on Elysium lands as on Base through Relay: amount, cost, time. A quote only, nothing is signed."],
  ["rialto ely fund <usdc>", "Turn USDC on Elysium into Venice credit: Relay to Base, then Venice's x402 top-up. Venice's minimum is 5 on arrival; the kit raises the amount when the bridge cost would leave it short. Needs HYPE for gas."],
  ["rialto ely bridge <usdc> --yes", "The first leg alone: USDC from Elysium to Base, same wallet. Keeps USDC on Base for x402 payments."],
  ["rialto ely pay <url> [-X POST] [-d body] [--max usdc] [--dry-run]", "Fetch a URL and pay in USDC on Base if it answers 402 with that option. --dry-run shows the price without paying."],
  ["rialto ely config token <address>", "Point the token commands at another address. Default: the Rialto token. RIALTO_ELYSIUM_TOKEN overrides it."],
  ["rialto ely token [address]", "An ERC-20 on Elysium: name, supply, share at the dead address, price and deepest pool."],
  ["rialto ely trades [address] [-l 20]", "Recent trades on the deepest pool: buys and sells, USD size, price, last hour totals."],
  ["rialto ely holders [address] [-n 20]", "Holders replayed from every transfer since block 1: count, top holders, concentration. Contracts such as the pool are flagged. No indexer."],
  ["rialto ely burns [address] [-l 20]", "Every transfer to the dead or zero address: sender, amount, time, transaction, total and percent of supply."],
  ["rialto ely burn <amount> --yes", "Burn Rialto from this wallet: a transfer to the dead address. The supply figure does not change; the tokens cannot move again. Irreversible."],
  ["rialto ely send <to> <amount> --yes [--hype]", "Send USDC (default) or HYPE from this wallet on Elysium. Irreversible."],
  ["rialto chat \"<prompt>\" [--model m] [--web]", "One Venice completion from the wallet's credit. --web adds private web search."],
  ["rialto venice balance", "Venice credit of the wallet that signs in. The key that holds the USDC is the key that signs in: every Venice call carries a fresh SIGN-IN-WITH-X header, so the wallet that pays the top-up is the wallet that spends it."],
  ["rialto config dailyLimitUsd 2", "Daily limit: the most USDC of x402 payments this wallet may sign per UTC day, across every run, the CLI and the MCP server. Checked against the receipts ledger before signing. off removes it."],
  ["rialto ely receipts [-n 20] [--since <date>]", "Every payment this kit signed, x402 payments and Venice top-ups: totals, by host, the last N. Read from ~/.rialto/receipts.jsonl, costs nothing."],
  ["rialto agent \"<goal>\" [-b 0.25] [--cap ely_pay=0.05]", "The budgeted reference agent: plans, calls tools, stops at the budget. --cap tool=usd caps one tool for the run; repeat it per tool."],
  ["rialto venice balance | ledger | models | search \"<q>\"", "Venice account, history, models, private web search."],
  ["rialto mcp", "Start the MCP server on stdio for Claude Code, Cursor, Codex or any MCP client."],
  ["rialto skill", "Print the SKILL.md for coding agents."],
  ["rialto config [key] [value]", "Read or set defaultModel, agentBudgetUsd, maxPaymentUsdg (the per-payment ceiling, in dollars), payAllowlist, toolCaps (ely_pay=0.05,venice=0.03)."],
];

function H2({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={id} className="mt-16 scroll-mt-24 text-2xl font-semibold tracking-tight text-ink">
      {children}
    </h2>
  );
}

function Docs() {
  return (
    <>
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link to="/" className="font-semibold tracking-tight text-ink">Rialto</Link>
        <nav className="flex items-center gap-6 text-sm text-ink-2">
          <a href="#install" className="r-underline hover:text-ink">Install</a>
          <a href="#fund" className="r-underline hover:text-ink">Fund</a>
          <a href="#commands" className="r-underline hover:text-ink">Commands</a>
          <a href="#mcp" className="r-underline hover:text-ink">MCP</a>
          <a href="#guardrails" className="r-underline hover:text-ink">Guardrails</a>
          <a href={GITHUB_URL} rel="noopener" target="_blank" className="r-underline hover:text-ink">GitHub</a>
          <a href={X_URL} rel="noopener" target="_blank" className="r-underline hover:text-ink">X</a>
        </nav>
      </header>
      <main className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <p className="font-mono text-xs uppercase tracking-wider text-brick">Docs · Elysium</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink">Rialto on Elysium</h1>
        <p className="mt-4 text-lg text-ink-2">One wallet on Elysium, the Layer 2 of Hyperliquid. It funds private Venice AI inference from its USDC and pays x402 endpoints under hard caps. Everything below runs on your machine; the private key never leaves it.</p>

        <H2 id="install">Install</H2>
        <p className="mt-3 text-ink-2">Node 20 or newer. The first command creates the wallet and prints the address to fund.</p>
        <div className="mt-3 space-y-2">
          <CopyCommand command={`npx ${TARBALL} ely init`} />
          <CopyCommand command={`npm i -g ${TARBALL}`} />
        </div>
        <p className="mt-3 text-sm text-ink-2">Send USDC on Elysium to the printed address, and a little HYPE: the bridge to Base is two transactions and Elysium's gas is paid in HYPE. Chain id 99901. USDC on Elysium is <code className="font-mono text-ink">0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65</code>.</p>

        <H2 id="fund">Fund Venice</H2>
        <p className="mt-3 text-ink-2">Venice takes top-ups in USDC on Base, not on Elysium. The kit does both legs inside the same wallet: Relay moves USDC from Elysium to Base (approve and deposit on Elysium), then Venice's own x402 endpoint takes a signature on Base and its facilitator settles it. The credit goes to the Venice ledger of the same address.</p>
        <div className="mt-3 space-y-2">
          <CopyCommand command="rialto ely quote 6" />
          <CopyCommand command="rialto ely fund 6" />
          <CopyCommand command="rialto venice balance" />
          <CopyCommand command={'rialto chat "Explain x402 in two sentences"'} />
        </div>
        <p className="mt-3 text-sm text-ink-2">Minimum top-up 5 USD on arrival. A quote taken on 2026-11-30 gave 5.97 USDC on Base for 6 on Elysium. The quote and the top-up leg on Base are verified live; the two bridge transactions on Elysium have not been run with real funds yet, so start with a small amount.</p>

        <H2 id="pay">Pay any x402 endpoint</H2>
        <p className="mt-3 text-ink-2">An endpoint that answers 402 with a USDC-on-Base option gets paid in one request: the kit signs an authorization for the exact amount and the endpoint's facilitator settles it, so the wallet needs no gas on Base. USDC on Elysium is a bridged token that cannot sign that kind of payment, which is why payments settle on Base. Keep USDC there with <code className="font-mono text-ink">rialto ely bridge</code>. The ceiling, the daily limit and the allowlist apply before anything is signed.</p>
        <div className="mt-3 space-y-2">
          <CopyCommand command="rialto ely pay https://api.venice.ai/api/v1/x402/top-up -X POST --dry-run" />
          <CopyCommand command="rialto ely pay https://example.com/x402/report --max 0.05" />
        </div>

        <H2 id="commands">Commands</H2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <tbody className="divide-y divide-line">
              {COMMANDS.map(([c, d]) => (
                <tr key={c}>
                  <td className="py-3 pr-4 align-top font-mono text-ink">{c}</td>
                  <td className="py-3 align-top text-ink-2">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <H2 id="token">The token</H2>
        <p className="mt-3 text-ink-2">The Rialto token on Elysium is <code className="font-mono text-ink">0x9B0fAE00a044Acf03dC171Fc0C7695689811ee4a</code>, live since November 30, 2026: 1,000,000,000 created, 18 decimals. Since kit 0.15.1 the token commands read it by default: name and supply from the chain, price and the deepest pool, the trade tape once the pool is listed. They take any other token address as argument.</p>
        <div className="mt-3 space-y-2">
          <CopyCommand command="rialto ely token" />
          <CopyCommand command="rialto ely holders -n 25" />
          <CopyCommand command="rialto ely burns" />
          <CopyCommand command="rialto ely trades -l 25" />
        </div>
        <p className="mt-3 text-sm text-ink-2">Supply and balances come from the Elysium RPC; set <code className="font-mono text-ink">RIALTO_RPC_ELYSIUM</code> for a private endpoint. Prices and trades come from GeckoTerminal, or from DexScreener while a new pool is not listed there yet. Holders and burns are replayed from the transfer logs, in the kit and on the site: <code className="font-mono text-ink">/api/ely/holders</code>, <code className="font-mono text-ink">/api/ely/burns</code>.</p>

        <H2 id="mcp">MCP for coding agents</H2>
        <p className="mt-3 text-ink-2">The local MCP server exposes the Elysium tools and Venice inference to Claude Code, Cursor, Codex or any MCP client. Reads are free; funding, bridging, sends and payments are marked so the agent asks first.</p>
        <div className="mt-3"><CopyCommand command={`{"mcpServers":{"rialto":{"command":"npx","args":["-y","${TARBALL}","mcp"]}}}`} /></div>
        <p className="mt-3 text-sm text-ink-2">Tools: ely_status, ely_token, ely_trades, ely_holders, ely_burns, ely_burn, ely_quote, ely_pay, ely_bridge, ely_fund, ely_send, receipts, venice_chat, venice_web_search, rialto_agent. <code className="font-mono text-ink">rialto skill</code> prints the SKILL.md.</p>

        <H2 id="guardrails">Guardrails</H2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-2">
          <li><code className="font-mono text-ink">maxPaymentUsdg</code>: the per-payment ceiling, in dollars (default 1).</li>
          <li><code className="font-mono text-ink">payAllowlist</code>: hosts the payer may pay. Empty means any HTTPS host.</li>
          <li><code className="font-mono text-ink">agentBudgetUsd</code>: hard budget for one agent run, inference plus payments (default 1).</li>
          <li><code className="font-mono text-ink">toolCaps</code>: one cap per tool inside a run. ely_pay is refused once its cap is spent; venice stops inference at its cap. A cap never loosens the per-payment ceiling: the payer applies the tighter of the two, the ceiling or what is left on the cap. Set per run with <code className="font-mono text-ink">--cap ely_pay=0.05 --cap venice=0.03</code>, or once with <code className="font-mono text-ink">rialto config toolCaps ely_pay=0.05,venice=0.03</code>.</li>
          <li><code className="font-mono text-ink">receipts.jsonl</code>: every payment the kit signs is appended to a local ledger by the payer itself, with time, URL, amount, status and the ceiling that applied. <code className="font-mono text-ink">rialto ely receipts</code>, MCP and agent tool <code className="font-mono text-ink">receipts</code> read it.</li>
          <li><code className="font-mono text-ink">dailyLimitUsd</code>: a cap on the x402 payments signed in one UTC day. The payer sums today's lines in the receipts ledger and refuses a payment that would cross the limit, before signing. Per-run caps stop one run; this one holds across a hundred runs, the CLI and the MCP server. Failed and unanswered payments count too: a signature is a commitment.</li>
          <li>The bridge refuses any step that is not a transaction on Elysium, and every irreversible command (bridge, send) refuses to run without <code className="font-mono text-ink">--yes</code>.</li>
          <li>Environment: <code className="font-mono text-ink">RIALTO_RPC_ELYSIUM</code>, <code className="font-mono text-ink">RIALTO_RPC_BASE</code>, <code className="font-mono text-ink">RIALTO_ELYSIUM_TOKEN</code>, <code className="font-mono text-ink">RIALTO_PRIVATE_KEY</code>, <code className="font-mono text-ink">VENICE_API_KEY</code> for key mode.</li>
        </ul>
        <p className="mt-10 text-sm text-ink-2">Not audited. Keep small balances in the agent wallet. Independent project, not affiliated with Venice AI, Kinetiq or Hyperliquid.</p>
      </main>
    </>
  );
}
