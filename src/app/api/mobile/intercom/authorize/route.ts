import { validIntercomTicket } from "@/lib/server/mobile-intercom";

export const dynamic = "force-dynamic";

// Caddy checks this before forwarding the SIP WebSocket upgrade to Asterisk.
export function GET(req: Request) {
  return new Response(null, {
    status: validIntercomTicket(req.headers.get("authorization")) ? 204 : 401,
    headers: { "Cache-Control": "no-store" },
  });
}
