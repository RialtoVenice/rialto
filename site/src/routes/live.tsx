import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getEly, type ElyData } from "../lib/live.functions";
import { PRIMARY_ORIGIN } from "../lib/site";

/** Live: the block, HYPE, the bridge quote and the Rialto tape, polled from the Elysium routes. */
export const Route = createFileRoute("/live")({
  loader: async () => getEly().catch(() => null),
  staleTime: 20_000,
  head: () => ({ meta: [{ title: "Rialto live" }, { name: "description", content: "Rialto on Elysium, right now: block, HYPE, the bridge to Base, the trade tape." }], links: [{ rel: "canonical", href: `${PRIMARY_ORIGIN}/live` }] }),
  component: Live,
});

type Trades = NonNullable<ElyData["trades"]>;
type Chain = NonNullable<ElyData["chain"]>;
type Quote = NonNullable<ElyData["quote"]>;
const fmt = (n: number, d = 0) => n.toLocaleString("en-US", { maximumFractionDigits: d });

function usePoll<T>(url: string | null, everyMs: number, initial: T | null) {
  const [data, setData] = useState<T | null>(initial);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    const run = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const r = (await (await fetch(url)).json()) as { ok: boolean; data?: T; error?: string };
        if (!alive) return;
        if (r.ok && r.data) {
          setData(r.data);
          setErr(null);
        } else setErr(r.error ?? "unavailable");
      } catch (e) {
        if (alive) setErr((e as Error).message);
      }
    };
    const id = setInterval(run, everyMs);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [url, everyMs]);
  return { data, err };
}

function Live() {
  const initial = Route.useLoaderData() as ElyData | null;
  const token = initial?.token ?? null;
  const { data: chain } = usePoll<Chain>("/api/ely/chain", 15_000, initial?.chain ?? null);
  const { data: quote } = usePoll<Quote>("/api/ely/quote?amount=6", 60_000, initial?.quote ?? null);
  // The tape only exists once the token address is published; until then there is nothing to poll.
  const { data: trades, err } = usePoll<Trades>(token ? "/api/ely/trades?limit=40" : null, 20_000, initial?.trades ?? null);
  const tape = token ? trades : null;
  return (
    <>
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link to="/" className="font-semibold tracking-tight text-ink">Rialto</Link>
        <nav className="flex items-center gap-6 text-sm text-ink-2"><Link to="/docs" className="r-underline hover:text-ink">Docs</Link><Link to="/explore" className="r-underline hover:text-ink">Explore</Link><Link to="/status" className="r-underline hover:text-ink">Status</Link></nav>
      </header>
      <main className="mx-auto max-w-6xl px-6 pb-24 pt-10">
        <p className="font-mono text-xs uppercase tracking-wider text-brick">Live · Elysium</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink">Rialto on Elysium, right now</h1>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-line bg-paper p-6"><p className="font-mono text-xs uppercase tracking-wider text-ink-2">Block</p><p className="mt-2 text-3xl font-semibold tracking-tight text-ink">{chain ? fmt(chain.block) : "…"}</p><p className="text-xs text-ink-2">{chain?.blockTime ? new Date(chain.blockTime * 1000).toISOString().slice(11, 19) + " UTC · chain id 99901" : ""}</p></div>
          <div className="rounded-xl border border-line bg-paper p-6"><p className="font-mono text-xs uppercase tracking-wider text-ink-2">HYPE</p><p className="mt-2 text-3xl font-semibold tracking-tight text-ink">{chain?.hypePriceUsd ? `$${fmt(chain.hypePriceUsd, 2)}` : "…"}</p><p className="text-xs text-ink-2">gas token · GeckoTerminal</p></div>
          <div className="rounded-xl border border-line bg-paper p-6"><p className="font-mono text-xs uppercase tracking-wider text-ink-2">6 USDC to Base</p><p className="mt-2 text-3xl font-semibold tracking-tight text-ink">{quote ? quote.to.usdc.toFixed(2) : "…"}</p><p className="text-xs text-ink-2">{quote ? `${quote.costPct}% cost · ${quote.transactionsOnElysium} transactions on Elysium · Relay quote, nothing signed` : ""}</p></div>
        </div>
        <div className="mt-8 rounded-xl border border-line bg-paper p-6">
          <div className="flex items-baseline justify-between"><p className="font-mono text-xs uppercase tracking-wider text-ink-2">Rialto tape{tape ? ` · ${tape.label}` : ""}</p><p className="font-mono text-xs text-ink-2">{tape ? `last $${tape.lastPriceUsd} · ${tape.lastHour.buys} buys / ${tape.lastHour.sells} sells in the last hour` : ""}</p></div>
          {!token ? (
            <p className="mt-3 text-sm text-ink-2">The token address is not published yet. The tape lights up the moment it is.</p>
          ) : tape ? (
            <ul className="mt-3 divide-y divide-line">
              {tape.trades.map((t) => (
                <li key={t.tx} className="grid grid-cols-[auto_auto_1fr_auto_auto] items-baseline gap-4 py-2 text-sm"><span className="font-mono text-xs text-ink-2">{t.time.slice(11, 19)}</span><span className={t.kind === "buy" ? "font-mono text-emerald-700" : "font-mono text-brick"}>{t.kind.toUpperCase()}</span><span className="font-mono text-ink">${t.usd.toFixed(2)} <span className="text-ink-2">@ ${t.priceUsd}</span></span><span className="font-mono text-xs text-ink-2">{t.trader.slice(0, 6)}…{t.trader.slice(-4)}</span><a className="r-underline font-mono text-xs text-brick" href={t.explorerUrl} target="_blank" rel="noopener">tx</a></li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-ink-2">{err ?? "Loading the tape…"}</p>
          )}
        </div>
        <p className="mt-10 text-sm text-ink-2">Same data by hand: <code className="font-mono text-ink">curl {PRIMARY_ORIGIN}/api/ely/chain</code>, <code className="font-mono text-ink">/api/ely/quote?amount=6</code>, <code className="font-mono text-ink">/api/ely/trades?token=&lt;address&gt;</code>, <code className="font-mono text-ink">/api/ely/wallet/&lt;address&gt;</code>.</p>
      </main>
    </>
  );
}
