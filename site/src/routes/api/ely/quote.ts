import { createFileRoute } from "@tanstack/react-router";
import { elyQuote } from "../../../lib/ely.server";
import { cors, guard } from "../../../lib/json.server";

export const Route = createFileRoute("/api/ely/quote")({
  server: { handlers: { GET: ({ request }) => { const q = new URL(request.url).searchParams; return guard(() => elyQuote(Number(q.get("amount") ?? 6)), request); }, OPTIONS: () => cors() } },
});
