# Rialto

Venice AI agent kit on Elysium, the Layer 2 of Hyperliquid, and the site that serves it. One wallet that funds private Venice AI inference from the USDC it holds and pays x402 endpoints, with every spend capped in code.

- Site, API, MCP and docs: https://rialto.casa
- Updates: https://x.com/RialtoVenice

| Folder | What it is |
|---|---|
| [`kit/`](kit/) | The `rialto` CLI, MCP server and reference agent (TypeScript, MIT). Builds with `npm install && npm run build`. |
| [`site/`](site/) | Source of rialto.casa: the public API routes (`/api/ely/*`, `/x402/*`, `/mcp`, `/llms.txt`), the pages and the Vercel adapter. |

## Quick start

```bash
npm i -g https://rialto.casa/downloads/rialto-kit-0.15.1.tgz
rialto ely init
rialto ely status
rialto ely quote 6
rialto agent "What does WHYPE trade at on Elysium, and what would 20 USDC land as on Base?" -b 0.10 --cap ely_pay=0.02
```

How the money moves, what is verified and what is not: see [`kit/README.md`](kit/README.md).

## License

MIT, see [LICENSE](LICENSE).
