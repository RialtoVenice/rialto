import { createFileRoute } from "@tanstack/react-router";
import { elyBurns, elyChain, elyHolders, elyQuote, elyTokenStats, elyTrades, publishedToken } from "../../../lib/ely.server";
import { cors, guard } from "../../../lib/json.server";

/** The strip under the header, as items, so one poll replaces four. */
export const Route = createFileRoute("/api/ely/ticker")({
  server: {
    handlers: {
      GET: ({ request }) =>
        guard(async () => {
          const fmt = (n: number, d = 0) => n.toLocaleString("en-US", { maximumFractionDigits: d });
          const live = !!publishedToken();
          const [chain, quote, st, trades, holders, burns] = await Promise.all([elyChain().catch(() => null), elyQuote(6).catch(() => null), live ? elyTokenStats().catch(() => null) : null, live ? elyTrades(undefined, 5).catch(() => null) : null, live ? elyHolders(undefined, 1).catch(() => null) : null, live ? elyBurns(undefined, 1).catch(() => null) : null]);
          const items: { k: string; v: string; tone?: "brick" | "up" | "down" }[] = [];
          if (st?.priceUsd) items.push({ k: "Rialto", v: `$${st.priceUsd.toLocaleString("en-US", { maximumSignificantDigits: st.priceUsd < 1 ? 4 : 6 })}`, tone: "brick" });
          if (st && st.change24hPct !== null) items.push({ k: "24h", v: `${st.change24hPct > 0 ? "+" : ""}${st.change24hPct}%`, tone: st.change24hPct >= 0 ? "up" : "down" });
          if (st?.volume24hUsd) items.push({ k: "24h volume", v: `$${fmt(st.volume24hUsd)}` });
          if (st?.liquidityUsd) items.push({ k: "liquidity", v: `$${fmt(st.liquidityUsd)}` });
          if (holders) items.push({ k: "holders", v: fmt(holders.holders) });
          if (burns?.count) items.push({ k: "burned", v: `${fmt(burns.burnedTotal)} (${burns.burnedPct}%)`, tone: "brick" });
          const hour = trades?.lastHour ?? st?.lastHour ?? null;
          if (hour) items.push({ k: "last hour", v: `${hour.buys} buys / ${hour.sells} sells`, tone: hour.buys >= hour.sells ? "up" : "down" });
          if (chain) items.push({ k: "Elysium block", v: fmt(chain.block) });
          if (chain?.hypePriceUsd) items.push({ k: "HYPE", v: `$${fmt(chain.hypePriceUsd, 2)}` });
          if (quote) items.push({ k: `${quote.from.usdc} USDC to Base`, v: `${quote.to.usdc.toFixed(2)} (${quote.costPct}% cost)` });
          return { items, fetchedAt: new Date().toISOString() };
        }, request),
      OPTIONS: () => cors(),
    },
  },
});
