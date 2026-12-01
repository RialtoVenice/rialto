import { createFileRoute } from "@tanstack/react-router";
import { elyBurns } from "../../../lib/ely.server";
import { cors, guard } from "../../../lib/json.server";

export const Route = createFileRoute("/api/ely/burns")({
  server: { handlers: { GET: ({ request }) => { const q = new URL(request.url).searchParams; return guard(() => elyBurns(q.get("token"), Number(q.get("limit") ?? 10)), request); }, OPTIONS: () => cors() } },
});
