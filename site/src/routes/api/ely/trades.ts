import { createFileRoute } from "@tanstack/react-router";
import { elyTrades } from "../../../lib/ely.server";
import { cors, guard } from "../../../lib/json.server";

export const Route = createFileRoute("/api/ely/trades")({
  server: { handlers: { GET: ({ request }) => { const q = new URL(request.url).searchParams; return guard(() => elyTrades(q.get("token"), Number(q.get("limit") ?? 40)), request); }, OPTIONS: () => cors() } },
});
