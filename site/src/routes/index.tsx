import { createFileRoute, Link } from "@tanstack/react-router";
import { CopyCommand } from "../components/copy-command";
import { CaBar } from "../components/ca-bar";
import { ThemeToggle } from "../components/theme-toggle";
import { StructuredData } from "../components/StructuredData";
import { HeroScene } from "../components/hero-scene";
import { getEly, getOrigin, type ElyData } from "../lib/live.functions";
import { Ticker } from "../components/ticker";
import { ELYSIUM_CHART, ELYSIUM_EXPLORER_TOKEN, ELYSIUM_TOKEN, PRIMARY_ORIGIN, X_URL } from "../lib/site";

const tarballUrl = (origin: string) => `${origin}/downloads/rialto-kit-0.16.0.tgz`;

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Rialto",
  sameAs: ["https://x.com/RialtoVenice"],
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Node.js 20+",
  description: "Venice AI agent kit for Elysium, the Layer 2 of Hyperliquid: wallet-native CLI, MCP server, USDC x402 payments and a budgeted reference agent.",
  url: PRIMARY_ORIGIN,
  license: "https://opensource.org/licenses/MIT",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
});

export const Route = createFileRoute("/")({
  loader: async () => {
    const [origin, ely] = await Promise.all([getOrigin().catch(() => PRIMARY_ORIGIN), getEly().catch(() => null)]);
    return { origin, ely };
  },
  staleTime: 60_000,
  head: ({ loaderData }) => ({ links: [{ rel: "canonical", href: `${(loaderData as { origin?: string } | undefined)?.origin ?? PRIMARY_ORIGIN}/` }] }),
  component: Index,
});

function ArrowGlyph() {
  return (
    <svg className="r-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function DownGlyph() {
  return (
    <svg className="r-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5v14M6 13l6 6 6-6" />
    </svg>
  );
}

function DownloadLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} className="r-down inline-flex items-center gap-1.5 text-ink hover:text-brick">
      {children}
      <DownGlyph />
    </a>
  );
}

function XGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function XLink({ className = "" }: { className?: string }) {
  return (
    <a href={X_URL} rel="noopener" target="_blank" aria-label="Rialto on X" className={`inline-flex items-center justify-center rounded-xl p-2 text-ink-2 transition hover:bg-brick-tint hover:text-brick ${className}`}>
      <XGlyph />
    </a>
  );
}

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M10 48c0-14 9.85-24 22-24s22 10 22 24" fill="none" stroke="#B8452F" strokeWidth="7" strokeLinecap="round" />
      <circle cx="32" cy="18" r="6" fill="#2F3A4A" />
    </svg>
  );
}

const TOOLS: { name: string; what: string }[] = [
  { name: "ely_status", what: "HYPE and USDC on Elysium, USDC on Base, current block, for any address." },
  { name: "ely_token", what: "Any ERC-20 on Elysium: name, supply, share at the dead address, price and pool." },
  { name: "ely_trades", what: "The trade tape of the deepest pool: buys, sells, USD size, last hour." },
  { name: "ely_holders", what: "Holders replayed from every transfer: count, top holders, contracts flagged." },
  { name: "ely_burns", what: "Every transfer to the dead address: sender, amount, time, transaction." },
  { name: "ely_quote", what: "What USDC on Elysium lands as on Base: amount, cost, time. Nothing signed." },
  { name: "ely_fund", what: "USDC on Elysium to Base, then Venice top-up. Confirmed by you first." },
  { name: "ely_bridge", what: "The first leg alone: USDC to Base, kept for x402 payments." },
  { name: "ely_pay", what: "Fetch a URL and pay the 402 in USDC on Base, under a ceiling, a daily limit and an allowlist." },
  { name: "ely_send", what: "Send USDC or HYPE from the agent wallet. Confirmed by you first." },
  { name: "receipts", what: "Every payment the kit signed, read from the local ledger." },
  { name: "venice_chat", what: "Private, uncensored inference paid from the wallet ledger." },
  { name: "venice_web_search", what: "Private web search through Venice." },
  { name: "rialto_agent", what: "The budgeted reference agent, as a tool." },
];

const CA_PENDING = "Contract address published here and on @RialtoVenice the moment the token is live. Anything else is not ours.";
const LIVE_SINCE = "November 30, 2026";

function Index() {
  const { origin, ely } = Route.useLoaderData() as { origin: string; ely: ElyData | null };
  const st = ely?.stats ?? null;
  const quote = ely?.quote ?? null;
  const fmt = (n: number | null | undefined, d = 0) => (n === null || n === undefined || Number.isNaN(n) ? "n/a" : n.toLocaleString("en-US", { maximumFractionDigits: d }));
  const usd = (n: number | null | undefined) => (n === null || n === undefined ? "n/a" : `$${n.toLocaleString("en-US", { maximumSignificantDigits: n < 1 ? 4 : 6 })}`);
  const SITE_URL = origin || PRIMARY_ORIGIN;
  const TARBALL = tarballUrl(SITE_URL);
  const INSTALL = `npx ${TARBALL} ely init`;
  const chartUrl = ELYSIUM_TOKEN ? (st?.chartUrl ?? ELYSIUM_CHART(ELYSIUM_TOKEN)) : undefined;
  const caBar = <CaBar chain="Elysium" pending={CA_PENDING} address={ELYSIUM_TOKEN || undefined} explorer={ELYSIUM_TOKEN ? ELYSIUM_EXPLORER_TOKEN(ELYSIUM_TOKEN) : undefined} chart={chartUrl} />;
  const hour = ely?.trades?.lastHour ?? st?.lastHour ?? null;
  const holders = ely?.holders ?? null;
  const burns = ely?.burns ?? null;
  const tickerItems = [
    ...(st?.priceUsd ? [{ k: "Rialto", v: usd(st.priceUsd), tone: "brick" as const }] : []),
    ...(st && st.change24hPct !== null ? [{ k: "24h", v: `${st.change24hPct > 0 ? "+" : ""}${st.change24hPct}%`, tone: st.change24hPct >= 0 ? ("up" as const) : ("down" as const) }] : []),
    ...(st?.volume24hUsd ? [{ k: "24h volume", v: `$${fmt(st.volume24hUsd)}` }] : []),
    ...(st?.liquidityUsd ? [{ k: "liquidity", v: `$${fmt(st.liquidityUsd)}` }] : []),
    ...(holders ? [{ k: "holders", v: fmt(holders.holders) }] : []),
    ...(burns?.count ? [{ k: "burned", v: `${fmt(burns.burnedTotal)} (${burns.burnedPct}%)`, tone: "brick" as const }] : []),
    ...(hour ? [{ k: "last hour", v: `${hour.buys} buys / ${hour.sells} sells`, tone: hour.buys >= hour.sells ? ("up" as const) : ("down" as const) }] : []),
    ...(ely?.chain ? [{ k: "Elysium block", v: fmt(ely.chain.block) }] : []),
    ...(ely?.chain?.hypePriceUsd ? [{ k: "HYPE", v: `$${fmt(ely.chain.hypePriceUsd, 2)}` }] : []),
    ...(quote ? [{ k: `${quote.from.usdc} USDC to Base`, v: `${quote.to.usdc.toFixed(2)} (${quote.costPct}% cost)` }] : []),
  ];
  return (
    <>
      <StructuredData json={JSON_LD} />
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <a href="/" className="flex items-center gap-2 font-semibold tracking-tight text-ink">
          <Mark />
          Rialto
        </a>
        <nav className="flex items-center gap-6 text-sm text-ink-2">
          <a href="#how" className="r-underline hidden hover:text-ink sm:inline">How it works</a>
          <Link to="/docs" className="r-underline hover:text-ink">Docs</Link>
          <Link to="/explore" className="r-underline hover:text-ink">Explore</Link>
          <Link to="/live" className="r-underline hover:text-ink">Live</Link>
          <Link to="/playground" className="r-underline hover:text-ink">Playground</Link>
          <a href="#tools" className="r-underline hidden hover:text-ink sm:inline">Tools</a>
          <a href="#token" className="r-underline hover:text-ink">Token</a>
          <a href="#faq" className="r-underline hidden hover:text-ink md:inline">FAQ</a>
          <a href="#downloads" className="r-underline hidden hover:text-ink sm:inline">Downloads</a>
          <a href={chartUrl ?? "#token"} rel="noopener" target={ELYSIUM_TOKEN ? "_blank" : undefined} className="r-primary inline-flex items-center gap-1.5 rounded-lg bg-brick px-3 py-1.5 text-sm font-medium text-white transition hover:bg-brick-2">{ELYSIUM_TOKEN ? "Rialto chart" : "Rialto on Elysium"}</a>
          <XLink />
          <ThemeToggle />
        </nav>
      </header>
      {tickerItems.length > 0 && <Ticker initial={tickerItems} endpoint="/api/ely/ticker" />}

      <main>
        {/* 1. Hero: the animated bridge first, whole and uncovered; the copy sits below it */}
        <section className="border-b border-line">
          <HeroScene />
          <div className="mx-auto max-w-6xl px-6 py-14 md:py-20">
            <div className="max-w-2xl">
              <p className="r-rise font-mono text-xs uppercase tracking-[0.18em] text-brick">Venice AI on Elysium</p>
              <h1 className="r-rise r-rise-2 mt-4 text-4xl font-semibold leading-none tracking-tighter text-ink md:text-6xl">Pay in USDC. Think with Venice.</h1>
              <p className="r-rise r-rise-3 mt-5 max-w-[52ch] text-base leading-relaxed text-ink-2">
                A wallet-native agent kit for Elysium, the Layer 2 of Hyperliquid: a CLI, an MCP server and a budgeted reference agent that fund private Venice inference from the USDC they already hold.
              </p>
              <div className="r-rise r-rise-4 mt-8 flex flex-wrap items-center gap-4">
                <a href="#install" className="r-primary inline-flex items-center gap-2 rounded-xl bg-brick px-5 py-3 text-sm font-medium text-white transition hover:bg-brick-2 active:scale-[0.98]">Install Rialto<ArrowGlyph /></a>
                <Link to="/docs" className="r-underline inline-flex items-center px-1 py-3 text-sm font-medium text-ink">Read the docs</Link>
              </div>
            </div>
            <div className="mt-10 max-w-3xl">{caBar}</div>
          </div>
        </section>

        {/* 2. Install strip */}
        <section id="install" className="border-b border-line bg-panel">
          <div className="mx-auto max-w-6xl px-6 py-10">
            <h2 className="text-2xl font-semibold tracking-tight text-ink">One command, one wallet</h2>
            <p className="mt-2 max-w-[60ch] text-ink-2">Node 20 or newer. It creates a wallet in your home folder, prints the address, and tells you exactly what to send to it.</p>
            <div className="mt-5">
              <CopyCommand command={INSTALL} />
            </div>
            <p className="mt-3 font-mono text-xs text-ink-2">
              Then: <span className="text-ink">rialto ely fund 6</span> turns USDC on Elysium into Venice credit, and <span className="text-ink">rialto chat "..."</span> spends it.
            </p>
          </div>
        </section>

        {/* 3. How it works */}
        <section id="how" className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="text-3xl font-semibold tracking-tight text-ink md:text-4xl">Three spans across the canal</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            <Span n="1" title="A wallet on Elysium">
              <code className="font-mono text-ink">rialto ely init</code> creates the key. <code className="font-mono text-ink">rialto ely status</code> shows HYPE, USDC and Venice credit. Send it USDC, and a little HYPE for gas.
            </Span>
            <Span n="2" title="Venice credit, from USDC">
              <code className="font-mono text-ink">rialto ely fund 6</code> carries USDC to Base through Relay, inside the same wallet, then tops up Venice through its own x402 endpoint. <code className="font-mono text-ink">rialto ely quote 6</code> shows the cost before anything moves{quote ? `: right now ${quote.from.usdc} USDC lands as ${quote.to.usdc.toFixed(2)} on Base.` : "."}
            </Span>
            <Span n="3" title="Think and pay">
              <code className="font-mono text-ink">rialto chat</code> and <code className="font-mono text-ink">rialto agent</code> use that credit for private inference. <code className="font-mono text-ink">rialto ely pay &lt;url&gt;</code> pays any x402 endpoint that takes USDC on Base: a signature, no gas, under your ceiling.
            </Span>
          </div>
        </section>

        {/* 4. Tools */}
        <section id="tools" className="border-t border-line">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <h2 className="text-3xl font-semibold tracking-tight text-ink md:text-4xl">Tools your coding agent gets</h2>
            <p className="mt-4 max-w-[62ch] text-ink-2">The local MCP server exposes them to Claude Code, Cursor, Codex or any MCP client. Reads need nothing; writes go through your wallet and your confirmation.</p>
            <ul className="mt-10 grid gap-x-10 md:grid-cols-2">
              {TOOLS.map((t) => (
                <li key={t.name} className="flex items-baseline justify-between gap-4 border-b border-line py-3 text-sm">
                  <code className="font-mono text-ink">{t.name}</code>
                  <span className="text-right text-ink-2">{t.what}</span>
                </li>
              ))}
            </ul>
            <div className="mt-8"><CopyCommand command={`npx -y ${TARBALL} mcp`} /></div>
          </div>
        </section>

        {/* 5. Token */}
        <section id="token" className="border-t border-line bg-panel">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <p className="font-mono text-xs uppercase tracking-wider text-brick">The Rialto token</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink md:text-4xl">{ELYSIUM_TOKEN ? "Rialto is live on Elysium." : "Rialto launches on Elysium."}</h2>
            <p className="mt-4 max-w-[62ch] text-ink-2">{ELYSIUM_TOKEN ? `A new token on Elysium, launched by us, live since ${LIVE_SINCE}. One address is ours: the one below, also posted by @RialtoVenice. Check it character by character; anything else claiming to be Rialto on Elysium is not ours.` : "A new token on Elysium, launched by us. The contract address is published here and on X the moment it goes live, nowhere else first. Anything claiming to be Rialto on Elysium before that is not ours."}</p>
            <div className="mt-6">{caBar}</div>
            {st ? (
              <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
                <div className="rounded-xl border border-line bg-paper p-6">
                  <p className="font-mono text-xs uppercase tracking-wider text-ink-2">Rialto on Elysium, right now</p>
                  <dl className="mt-4 grid gap-5 sm:grid-cols-3">
                    <div><dt className="font-mono text-xs text-ink-2">Price</dt><dd className="mt-1 text-lg font-semibold tracking-tight text-ink">{usd(st.priceUsd)}</dd></div>
                    <div><dt className="font-mono text-xs text-ink-2">24h</dt><dd className="mt-1 text-lg font-semibold tracking-tight text-ink">{st.change24hPct === null ? "n/a" : `${st.change24hPct > 0 ? "+" : ""}${st.change24hPct}%`}</dd></div>
                    <div><dt className="font-mono text-xs text-ink-2">FDV</dt><dd className="mt-1 text-lg font-semibold tracking-tight text-ink">{st.fdvUsd ? `$${fmt(st.fdvUsd)}` : "n/a"}</dd></div>
                    <div><dt className="font-mono text-xs text-ink-2">Liquidity</dt><dd className="mt-1 text-lg font-semibold tracking-tight text-ink">{st.liquidityUsd ? `$${fmt(st.liquidityUsd)}` : "n/a"}</dd></div>
                    <div><dt className="font-mono text-xs text-ink-2">24h volume</dt><dd className="mt-1 text-lg font-semibold tracking-tight text-ink">{st.volume24hUsd ? `$${fmt(st.volume24hUsd)}` : "n/a"}</dd></div>
                    <div><dt className="font-mono text-xs text-ink-2">Supply</dt><dd className="mt-1 text-lg font-semibold tracking-tight text-ink">{fmt(st.supply)}</dd></div>
                  </dl>
                  <p className="mt-4 text-xs text-ink-2">{st.pool ? `Deepest pool: ${st.pool.name} on ${st.pool.dex}. ` : ""}{st.pools === 1 ? "1 pool lists" : `${st.pools} pools list`} the token. {fmt(st.atDeadAddress)} Rialto ({st.atDeadPct}%) sit at the dead address. Supply read from the chain, price from {st.source === "dexscreener" ? "DexScreener" : "GeckoTerminal"}. Same data: /api/ely/token</p>
                </div>
                <div className="rounded-xl border border-line bg-paper p-6">
                  <p className="font-mono text-xs uppercase tracking-wider text-ink-2">Last hour</p>
                  {ely?.trades ? (
                    <>
                      <p className="mt-2 text-3xl font-semibold tracking-tight text-ink">{ely.trades.lastHour.buys} <span className="text-base font-medium text-ink-2">buys</span> · {ely.trades.lastHour.sells} <span className="text-base font-medium text-ink-2">sells</span></p>
                      <p className="mt-1 text-sm text-ink-2">${fmt(ely.trades.lastHour.buyUsd)} bought, ${fmt(ely.trades.lastHour.sellUsd)} sold on {ely.trades.label}.</p>
                      <ul className="mt-4 divide-y divide-line">
                        {ely.trades.trades.slice(0, 8).map((t) => (
                          <li key={t.tx} className="flex items-baseline justify-between gap-3 py-1.5 text-xs"><span className={t.kind === "buy" ? "font-mono text-emerald-700" : "font-mono text-brick"}>{t.kind.toUpperCase()}</span><span className="font-mono text-ink">${t.usd.toFixed(2)}</span><a className="r-underline font-mono text-ink-2" href={t.explorerUrl} target="_blank" rel="noopener">tx</a></li>
                        ))}
                      </ul>
                    </>
                  ) : hour ? (
                    <>
                      <p className="mt-2 text-3xl font-semibold tracking-tight text-ink">{hour.buys} <span className="text-base font-medium text-ink-2">buys</span> · {hour.sells} <span className="text-base font-medium text-ink-2">sells</span></p>
                      <p className="mt-1 text-sm text-ink-2">Counts from DexScreener. The trade-by-trade tape appears here once GeckoTerminal lists the pool.</p>
                      {st.chartUrl && <p className="mt-4"><a className="r-underline text-sm font-medium text-brick" href={st.chartUrl} target="_blank" rel="noopener">Open the chart</a></p>}
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-ink-2">No pool lists the token yet.</p>
                  )}
                </div>
                {holders && (
                  <div className={`rounded-xl border border-line bg-paper p-6 ${burns ? "" : "lg:col-span-2"}`}>
                    <p className="font-mono text-xs uppercase tracking-wider text-ink-2">Holders, replayed from every transfer</p>
                    <p className="mt-2 text-3xl font-semibold tracking-tight text-ink">{fmt(holders.holders)} <span className="text-base font-medium text-ink-2">addresses · {fmt(holders.transfers)} transfers · top 10 hold {holders.top10SharePct}%</span></p>
                    <ul className="mt-4 divide-y divide-line">
                      {holders.top.map((h, i) => (
                        <li key={h.address} className="grid grid-cols-[auto_auto_1fr_auto] items-baseline gap-4 py-2 text-sm"><span className="font-mono text-xs text-ink-2">{i + 1}</span><a className="r-underline font-mono text-xs text-ink" href={h.explorerUrl} target="_blank" rel="noopener">{h.address.slice(0, 6)}…{h.address.slice(-4)}</a><span className="truncate text-xs text-ink-2">{h.label}</span><span className="font-mono text-xs text-ink">{h.sharePct}%</span></li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs text-ink-2">An address holds what it received minus what it sent, counted from the first transfer (block {fmt(holders.firstBlock)}) to block {fmt(holders.asOfBlock)}. Contracts such as the liquidity pool are flagged, not hidden. Same data: /api/ely/holders</p>
                  </div>
                )}
                {burns && (
                  <div className={`rounded-xl border border-line bg-paper p-6 ${holders ? "" : "lg:col-span-2"}`}>
                    <p className="font-mono text-xs uppercase tracking-wider text-ink-2">Burn ledger, from the chain</p>
                    {burns.count > 0 ? (
                      <>
                        <p className="mt-2 text-3xl font-semibold tracking-tight text-ink tabular-nums">{fmt(burns.burnedTotal)}</p>
                        <p className="mt-1 text-sm text-ink-2">Rialto burned · {burns.burnedPct}% of supply · {burns.count} burn{burns.count === 1 ? "" : "s"} from {burns.burners} address{burns.burners === 1 ? "" : "es"}</p>
                        <ul className="mt-4 divide-y divide-line">
                          {burns.burns.map((b) => (
                            <li key={b.tx} className="py-2.5 text-sm">
                              <div className="flex items-baseline justify-between gap-3">
                                <span className="font-mono tabular-nums text-ink">{fmt(b.amount)} Rialto</span>
                                <a className="r-underline font-mono text-xs text-brick" href={b.explorerUrl} target="_blank" rel="noopener" aria-label={`Burn transaction of ${fmt(b.amount)} Rialto on the explorer`}>tx</a>
                              </div>
                              <div className="mt-0.5 flex items-baseline justify-between gap-3 text-xs text-ink-2">
                                <a className="r-underline font-mono" href={b.fromUrl} target="_blank" rel="noopener">{b.from.slice(0, 6)}…{b.from.slice(-4)}</a>
                                <span className="tabular-nums">{b.time ? `${b.time.slice(0, 16).replace("T", " ")} UTC` : `block ${fmt(b.block)}`}</span>
                              </div>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-3 text-xs text-ink-2">A burn here is a transfer to 0x…dEaD: the supply figure stays at {fmt(burns.supply)}, the tokens can never move again. Every transfer to the dead or zero address since block {fmt(burns.firstBlock)} is counted. Same data: /api/ely/burns</p>
                      </>
                    ) : (
                      <p className="mt-2 text-sm text-ink-2">No burn yet. Every transfer to the dead or zero address appears here, read from the chain.</p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-8 grid gap-6 md:grid-cols-3">
                <div className="rounded-xl border border-line bg-paper p-6">
                  <p className="font-mono text-xs uppercase tracking-wider text-ink-2">At launch</p>
                  <p className="mt-2 text-sm text-ink-2">The kit reads the token from the chain on day one: name, supply, price, the deepest pool, the trade tape. <code className="font-mono text-ink">rialto ely token</code>, <code className="font-mono text-ink">rialto ely trades</code>.</p>
                </div>
                <div className="rounded-xl border border-line bg-paper p-6">
                  <p className="font-mono text-xs uppercase tracking-wider text-ink-2">One address</p>
                  <p className="mt-2 text-sm text-ink-2">Only one address is ours: the one printed on this page and posted by @RialtoVenice. Check it character by character before you trade.</p>
                </div>
                <div className="rounded-xl border border-line bg-paper p-6">
                  <p className="font-mono text-xs uppercase tracking-wider text-ink-2">On the site</p>
                  <p className="mt-2 text-sm text-ink-2">Price, liquidity and the tape appear here, read from Elysium, the moment the address is set. Nothing typed by hand.</p>
                </div>
              </div>
            )}
            <p className="mt-6 text-sm text-ink-2">Read it yourself: <code className="font-mono text-ink">rialto ely token</code>, <code className="font-mono text-ink">holders</code>, <code className="font-mono text-ink">burns</code> and <code className="font-mono text-ink">trades</code> use this address by default.</p>
          </div>
        </section>

        {/* 6. FAQ */}
        <section id="faq" className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="text-3xl font-semibold tracking-tight text-ink md:text-4xl">Questions</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-2">
            <Faq q="Is Rialto an official Venice AI product?">No. Rialto is an independent kit built on Venice's public x402 API. Venice bills the wallet that signs; Rialto holds no key and no credit.</Faq>
            <Faq q="Why Elysium?">It is where we build now: the Layer 2 of Hyperliquid, an EVM chain with gas in HYPE, live since November 9, 2026. Venice does not take payments on Elysium, so the kit carries USDC to Base for you and shows the cost before it moves anything.</Faq>
            <Faq q="What does funding cost?">{`Two transactions on Elysium, paid in HYPE, and the bridge fee${quote ? `: right now ${quote.from.usdc} USDC lands as ${quote.to.usdc.toFixed(2)} on Base (${quote.costPct}%)` : ""}. Venice's minimum top-up is 5 USD. On Base, top-ups and payments are signatures and cost no gas.`}</Faq>
            <Faq q="What does a payment look like?">An x402 endpoint answers 402 with the price in USDC on Base. The kit signs an authorization for that exact amount and the server's facilitator settles it. One request, one receipt, no account.</Faq>
            <Faq q="What are the guardrails?">A per-payment ceiling (maxPaymentUsdg, in dollars), per-tool caps, a daily limit, an optional allowlist of hosts the payer may pay, a hard budget per agent run, and a confirmation line on every irreversible command.</Faq>
            <Faq q="Where is the token?">{`On Elysium, at ${ELYSIUM_TOKEN}. It is printed with a copy button at the top of this page and posted by @RialtoVenice. Only trust that address.`}</Faq>
            <Faq q="Can an agent use it without a human?">Yes, within the limits you set. The MCP tools expose balances, the token, payments and Venice inference; funding, bridging and sends are marked so the agent asks first.</Faq>
            <Faq q="What is tested, and what is not?">Every read, the bridge quote and every guard run against the live chain and a real 402. The bridge itself, two transactions on Elysium, has not been run with real funds yet. Start small.</Faq>
          </div>
        </section>

        {/* 7. Changelog */}
        <section id="changelog" className="border-t border-line bg-panel">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <h2 className="text-3xl font-semibold tracking-tight text-ink md:text-4xl">What changed</h2>
            <ul className="mt-10 divide-y divide-line border-y border-line">
              <Change date="Dec 1, 2026" what="Kit 0.16.0: the ledger comes to Elysium. rialto ely holders replays every transfer since block 1 into holders, with contracts flagged. rialto ely burns lists every transfer to the dead or zero address: sender, amount, time, transaction. rialto ely burn sends Rialto to the dead address. The site shows the same burn ledger (/api/ely/burns) and the total on the ticker. Fixed: a wallet with an EIP-7702 delegation was labelled contract in the holder list; it is a wallet." />
              <Change date="Nov 30, 2026" what="The Rialto token is live on Elysium: 0x9B0fAE00a044Acf03dC171Fc0C7695689811ee4a, 1,000,000,000 created, first transfer in block 14,032,799 at 22:34 UTC. The site reads it from the chain: supply, and holders replayed from every transfer (/api/ely/holders). Price, liquidity and last-hour counts come from DexScreener until GeckoTerminal lists the pool. Kit 0.15.1 uses this address by default." />
              <Change date="Nov 30, 2026" what="Rialto launches on Elysium, the Layer 2 of Hyperliquid. Kit 0.15.0: rialto ely init, status, quote, bridge, fund, pay, token, trades and send. Funding goes from USDC on Elysium to Base through Relay, then Venice's own x402 top-up, inside the same wallet; x402 payments are signed in USDC on Base. The guards are unchanged: per-payment ceiling, per-tool caps, daily limit, allowlist, receipts. New: a payment that got no answer is recorded and counts against the daily limit. Not yet run with real funds: the two bridge transactions on Elysium. The token section fills in the day the address is published." />
              <Change date="Nov 13, 2026" what="Kit 0.14.0: one key, end to end. The key that pays the Venice top-up is the key that signs in and spends the credit. Also fixed: a per-tool cap larger than the per-payment ceiling used to replace it; the payer now applies the tighter of the two." />
              <Change date="Nov 12, 2026" what="Kit 0.13.0: a daily limit. rialto config dailyLimitUsd 2 caps the x402 payments the wallet signs per UTC day, across every run, the CLI and the MCP server. The payer checks the receipts ledger before signing and refuses what would cross the limit. Per-run caps stop one run; this stops a hundred." />
              <Change date="Nov 6, 2026" what="Kit 0.12.0: a local ledger of every payment the kit signs. ~/.rialto/receipts.jsonl gets one line per x402 payment or Venice top-up (time, URL, amount, status, settlement reference, ceiling), written by the payer itself. The receipts command sums it up; the agent and the MCP read it through the receipts tool." />
              <Change date="Nov 4, 2026" what="Kit 0.11.0: per-tool caps for the agent. rialto agent --cap ely_pay=0.05 --cap venice=0.03 gives each tool its own ceiling for the run: a paying tool is refused once its cap is spent, venice stops inference at its cap. The run budget counts payments too. Also in config as toolCaps, and in the MCP rialto_agent tool." />
            </ul>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="downloads" className="border-t border-line bg-panel">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 md:grid-cols-3">
          <div>
            <p className="flex items-center gap-2 font-semibold text-ink">
              <Mark />
              Rialto
            </p>
            <p className="mt-3 max-w-[36ch] text-sm text-ink-2">Not audited. Keep small balances in the agent wallet. The private key never leaves your machine.</p>
            <p className="mt-3 max-w-[36ch] text-sm text-ink-2">Independent project. Not affiliated with Venice AI, Kinetiq or Hyperliquid. Rialto uses their public APIs like any developer.</p>
            <div className="mt-4 flex items-center gap-2">
              <XLink className="-ml-2" />
              <span className="text-sm text-ink-2">Follow Rialto on X</span>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-mono text-xs uppercase tracking-wider text-ink-2">Downloads</p>
            <p><DownloadLink href="/downloads/rialto-kit-0.16.0.tgz">rialto-kit-0.16.0.tgz</DownloadLink></p>
            <p><DownloadLink href="/downloads/rialto-kit-source.zip">Source, zip</DownloadLink></p>
            <p><DownloadLink href="/downloads/SKILL.md">SKILL.md for agents</DownloadLink></p>
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-mono text-xs uppercase tracking-wider text-ink-2">Around the bridge</p>
            <p><a className="r-underline text-ink" href="https://docs.venice.ai/guides/integrations/x402-venice-api" rel="noopener">Venice x402 guide</a></p>
            <p><a className="r-underline text-ink" href="https://builtinvenice.ai/" rel="noopener">Built in Venice</a></p>
            <p><a className="r-underline text-ink" href="https://elysium.kinetiq.xyz/explorer" rel="noopener">Elysium explorer</a> · <a className="r-underline text-ink" href="https://elysium.kinetiq.xyz/docs" rel="noopener">Elysium docs</a></p>
            <p><Link className="r-underline text-ink" to="/status">Status</Link> · <a className="r-underline text-ink" href="https://www.x402.org/" rel="noopener">x402 protocol</a> · <a className="r-underline text-ink" href="/llms.txt">llms.txt</a></p>
          </div>
        </div>
      </footer>
    </>
  );
}

function Span({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <div className="relative rounded-xl border border-line bg-panel p-6">
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-brick-tint font-mono text-sm text-brick">{n}</span>
      <h3 className="mt-4 text-lg font-semibold tracking-tight text-ink">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-ink-2">{children}</p>
    </div>
  );
}

function Faq({ q, children }: { q: string; children: string }) {
  return (
    <div>
      <h3 className="text-lg font-semibold tracking-tight text-ink">{q}</h3>
      <p className="mt-2 text-sm leading-relaxed text-ink-2">{children}</p>
    </div>
  );
}

function Change({ date, what }: { date: string; what: string }) {
  return (
    <li className="grid gap-1 py-4 md:grid-cols-[160px_1fr] md:gap-6">
      <span className="font-mono text-xs text-ink-2">{date}</span>
      <span className="text-ink">{what}</span>
    </li>
  );
}
