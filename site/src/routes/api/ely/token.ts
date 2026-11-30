import { createFileRoute } from "@tanstack/react-router";
import { elyTokenStats } from "../../../lib/ely.server";
import { cors, guard } from "../../../lib/json.server";

export const Route = createFileRoute("/api/ely/token")({
  server: { handlers: { GET: ({ request }) => { const q = new URL(request.url).searchParams; return guard(() => elyTokenStats(q.get("token")), request); }, OPTIONS: () => cors() } },
});
