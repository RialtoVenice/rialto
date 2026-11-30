import { createFileRoute, Link } from "@tanstack/react-router";
import { ElyWalletCard } from "../components/ely-wallet-card";
import { PRIMARY_ORIGIN } from "../lib/site";

/** Explore: any wallet on Elysium, read from the chain. */
export const Route = createFileRoute("/explore")({
  head: () => ({ meta: [{ title: "Rialto explore" }, { name: "description", content: "Any wallet on Elysium: HYPE, USDC and Rialto balances, read from the chain." }], links: [{ rel: "canonical", href: `${PRIMARY_ORIGIN}/explore` }] }),
  component: () => (
    <>
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link to="/" className="font-semibold tracking-tight text-ink">Rialto</Link>
        <nav className="flex items-center gap-6 text-sm text-ink-2"><Link to="/docs" className="r-underline hover:text-ink">Docs</Link><Link to="/live" className="r-underline hover:text-ink">Live</Link><Link to="/status" className="r-underline hover:text-ink">Status</Link></nav>
      </header>
      <main className="mx-auto max-w-6xl px-6 pb-24 pt-10">
        <p className="font-mono text-xs uppercase tracking-wider text-brick">Explore · Elysium</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink">What does a wallet hold?</h1>
        <div className="mt-8"><ElyWalletCard /></div>
      </main>
    </>
  ),
});
