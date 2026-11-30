import { createFileRoute } from "@tanstack/react-router";
import { elyHolders } from "../../../lib/ely.server";
import { cors, guard } from "../../../lib/json.server";

export const Route = createFileRoute("/api/ely/holders")({
  server: { handlers: { GET: ({ request }) => { const q = new URL(request.url).searchParams; return guard(() => elyHolders(q.get("token"), Number(q.get("top") ?? 10)), request); }, OPTIONS: () => cors() } },
});
