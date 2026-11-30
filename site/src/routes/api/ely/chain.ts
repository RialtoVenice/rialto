import { createFileRoute } from "@tanstack/react-router";
import { elyChain } from "../../../lib/ely.server";
import { cors, guard } from "../../../lib/json.server";

export const Route = createFileRoute("/api/ely/chain")({
  server: { handlers: { GET: ({ request }) => { return guard(() => elyChain(), request); }, OPTIONS: () => cors() } },
});
