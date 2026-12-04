import { createHmac } from "node:crypto";
import { PrismaClient } from "../generated/prisma/client";

export function sign(body: string, secret: string) {
  return `sha256=${createHmac("sha256", secret).update(body, "utf8").digest("hex")}`;
}

export async function deliverPending(db: PrismaClient, url: string, secret: string) {
  const events = await db.webhookEvent.findMany({ where: { deliveredAt: null, nextAttempt: { lte: new Date() } }, orderBy: { nextAttempt: "asc" }, take: 20 });
  for (const event of events) {
    let delivered = false;
    try {
      const result = await fetch(url, { method: "POST", redirect: "error", headers: { "content-type": "application/json", "x-pix-signature": sign(event.body, secret) }, body: event.body, signal: AbortSignal.timeout(5000) });
      delivered = result.ok;
    } catch { /* Retry from the outbox after transient delivery failures. */ }
    const attempts = event.attempts + 1;
    await db.webhookEvent.updateMany({ where: { eventId: event.eventId, deliveredAt: null }, data: { attempts: { increment: 1 }, ...(delivered ? { deliveredAt: new Date() } : { nextAttempt: new Date(Date.now() + Math.min(300000, 1000 * 2 ** Math.min(attempts, 8))) }) } });
    console.info(JSON.stringify({ event: "webhook.delivery", eventId: event.eventId, delivered, attempts }));
  }
}
