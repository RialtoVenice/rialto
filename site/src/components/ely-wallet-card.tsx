import { useEffect, useState } from "react";

type Wallet = { address: string; hype: number; usdc: number; rialto: number | null; token: string | null; explorerUrl: string };
const fmt = (n: number, d = 4) => n.toLocaleString("en-US", { maximumFractionDigits: d });

/** Paste any address on Elysium, read its HYPE, USDC and (once the token is published) Rialto balances from the chain. */
export function ElyWalletCard() {
  const [input, setInput] = useState("");
  const [data, setData] = useState<Wallet | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    try {
      const last = window.localStorage.getItem("rialto.ely.address");
      if (last) setInput(last);
    } catch {
      /* ignore */
    }
  }, []);
  async function check(address: string) {
    const a = address.trim();
    if (!/^0x[0-9a-fA-F]{40}$/.test(a)) {
      setError("Paste an address: 0x followed by 40 hex characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = (await (await fetch(`/api/ely/wallet/${a}`)).json()) as { ok: boolean; data?: Wallet; error?: string };
      if (!r.ok || !r.data) throw new Error(r.error ?? "unavailable");
      setData(r.data);
      try {
        window.localStorage.setItem("rialto.ely.address", a);
      } catch {
        /* ignore */
      }
    } catch (e) {
      setData(null);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="rounded-xl border border-line bg-paper p-6">
      <p className="font-mono text-xs uppercase tracking-wider text-ink-2">Any wallet on Elysium</p>
      <p className="mt-2 text-sm text-ink-2">Paste any address. Balances come straight from the Elysium RPC. Nothing to sign, nothing stored on the server.</p>
      <form className="mt-4 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void check(input); }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="0x address" spellCheck={false} autoComplete="off" aria-label="Wallet address" className="min-w-0 flex-1 rounded-lg border border-line bg-panel px-3 py-2 font-mono text-sm text-ink outline-none focus:border-brick" />
        <button type="submit" disabled={busy} className="rounded-lg bg-brick px-4 py-2 text-sm font-medium text-white transition hover:bg-brick-2 disabled:opacity-60">{busy ? "Reading…" : "Read"}</button>
      </form>
      {error && <p className="mt-3 text-sm text-brick">{error}</p>}
      {data && (
        <>
          <dl className="mt-6 grid gap-5 sm:grid-cols-3">
            <div><dt className="font-mono text-xs text-ink-2">HYPE</dt><dd className="mt-1 text-lg font-semibold tracking-tight text-ink">{fmt(data.hype)}</dd></div>
            <div><dt className="font-mono text-xs text-ink-2">USDC</dt><dd className="mt-1 text-lg font-semibold tracking-tight text-ink">{fmt(data.usdc, 2)}</dd></div>
            <div><dt className="font-mono text-xs text-ink-2">Rialto</dt><dd className="mt-1 text-lg font-semibold tracking-tight text-ink">{data.rialto === null ? "—" : fmt(data.rialto, 2)}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-ink-2">{data.token ? "" : "The Rialto token address is not published yet; that balance fills in the moment it is. "}<a className="r-underline text-brick" href={data.explorerUrl} target="_blank" rel="noopener">Open on the explorer</a> · same data: /api/ely/wallet/{data.address.slice(0, 6)}…</p>
        </>
      )}
    </div>
  );
}
