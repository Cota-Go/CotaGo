import { createHmac, timingSafeEqual } from "node:crypto";
import type { OrderRepository, PaymentEvent } from "../application/orders";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function parseEvent(value: unknown): PaymentEvent | null {
  if (!value || typeof value !== "object") return null;
  const e = value as Record<string, unknown>;
  if (typeof e.eventId !== "string" || !e.eventId || e.type !== "charge.paid" || e.status !== "PAID" || typeof e.txid !== "string" || !e.txid || typeof e.externalId !== "string" || !uuid.test(e.externalId) || typeof e.payerAccountId !== "string" || typeof e.recipientAccountId !== "string" || typeof e.amountCents !== "number" || !Number.isSafeInteger(e.amountCents) || e.amountCents <= 0) return null;
  return e as PaymentEvent;
}
export function createPixWebhookHandler(getRepo: () => Pick<OrderRepository, "confirmPayment">, getSecret: () => string | undefined) {
  return async (request: Request) => {
    const secret = getSecret();
    if (!secret) return Response.json({ error: "Webhook não configurado." }, { status: 503 });
    const signature = /^sha256=([0-9a-f]{64})$/i.exec(request.headers.get("x-pix-signature") ?? "");
    if (!signature) return Response.json({ error: "Assinatura inválida." }, { status: 401 });
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > 8192) return Response.json({ error: "Corpo muito grande." }, { status: 413 });
    const expected = createHmac("sha256", secret).update(raw, "utf8").digest();
    const supplied = Buffer.from(signature[1], "hex");
    if (supplied.length !== expected.length || !timingSafeEqual(expected, supplied)) return Response.json({ error: "Assinatura inválida." }, { status: 401 });
    let data: unknown;
    try { data = JSON.parse(raw); } catch { return Response.json({ error: "Evento inválido." }, { status: 400 }); }
    const event = parseEvent(data);
    if (!event) return Response.json({ error: "Evento inválido." }, { status: 400 });
    try {
      if (!await getRepo().confirmPayment(event)) return Response.json({ error: "Cobrança não corresponde à ordem." }, { status: 409 });
      return Response.json({ received: true });
    } catch { return Response.json({ error: "Não foi possível processar o evento." }, { status: 503 }); }
  };
}
