import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { ServiceError, Simulator, validId } from "./service";

export function authenticated(header: string | undefined, key: string): boolean {
  const actual = Buffer.from(header ?? "", "utf8");
  const expected = Buffer.from(`Bearer ${key}`, "utf8");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16384) throw new ServiceError(413, "Body too large");
    chunks.push(chunk);
  }
  try {
    const value: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (value === null || Array.isArray(value) || typeof value !== "object") throw new Error();
    return value as Record<string, unknown>;
  } catch { throw new ServiceError(400, "Invalid JSON"); }
}

const uuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export function createHttpServer(service: Simulator, apiKey: string) {
  return createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const send = (status: number, value: unknown) => { res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }); res.end(JSON.stringify(value)); };
    if (!authenticated(req.headers.authorization, apiKey)) { send(401, { error: "Unauthorized" }); return; }
    try {
      const path = new URL(req.url ?? "/", "http://localhost").pathname.split("/").filter(Boolean);
      if (req.method === "GET" && path.length === 1 && path[0] === "health") return send(200, { status: "ok", mode: "simulated" });
      if (path[0] === "accounts" && path.length === 2 && validId(path[1])) {
        if (req.method === "GET") return send(200, await service.getAccount(path[1]));
        if (req.method === "PUT") {
          const data = await body(req);
          if (data.kind !== "INVESTOR" && data.kind !== "CUSTODY") throw new ServiceError(400, "Invalid account kind");
          return send(200, await service.account(path[1], data.kind));
        }
      }
      if (path[0] === "charges" && path.length === 1 && req.method === "POST") {
        const data = await body(req);
        if (!validId(data.externalId) || !validId(data.payerAccountId) || !validId(data.recipientAccountId) || typeof data.amountCents !== "number") throw new ServiceError(400, "Invalid charge");
        return send(200, await service.createCharge({ externalId: data.externalId, payerAccountId: data.payerAccountId, recipientAccountId: data.recipientAccountId, amountCents: data.amountCents }));
      }
      if (path[0] === "charges" && path[1] && uuid(path[1])) {
        if (req.method === "GET" && path.length === 2) return send(200, await service.getCharge(path[1]));
        if (req.method === "POST" && path.length === 3 && path[2] === "pay") {
          const data = await body(req);
          if (!validId(data.payerAccountId)) throw new ServiceError(400, "Invalid payer");
          return send(200, await service.pay(path[1], data.payerAccountId));
        }
      }
      return send(404, { error: "Not found" });
    } catch (error) {
      if (error instanceof ServiceError) return send(error.status, { error: error.message, ...(error.code ? { code: error.code } : {}) });
      console.error(JSON.stringify({ event: "request.error", message: "Internal error" }));
      return send(500, { error: "Internal error" });
    }
  });
}
