import { createFileRoute } from "@tanstack/react-router";
import { elyWallet } from "../../../../lib/ely.server";
import { cors, guard } from "../../../../lib/json.server";

export const Route = createFileRoute("/api/ely/wallet/$address")({
  server: { handlers: { GET: ({ params, request }) => { return guard(() => elyWallet(params.address), request); }, OPTIONS: () => cors() } },
});
