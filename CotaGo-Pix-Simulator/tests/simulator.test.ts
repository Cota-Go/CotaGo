import { createHmac, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { AddressInfo } from "node:net";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { config } from "../src/config";
import { createHttpServer } from "../src/http";
import { Simulator } from "../src/service";
import { deliverPending } from "../src/webhooks";

test("refuses incomplete, weak and insecure configurations", () => {
  const env = { DATABASE_URL: "postgresql://localhost/test", PIX_API_KEY: "a".repeat(32), PIX_WEBHOOK_SECRET: "b".repeat(32), PIX_WEBHOOK_URL: "http://example.com/webhook" };
  expect(() => config(env)).toThrow("HTTPS");
  expect(() => config({ ...env, COTAGO_ENV: "local", PIX_API_KEY: "weak" })).toThrow("32 characters");
  expect(config({ ...env, COTAGO_ENV: "local" }).initialBalanceCents).toBe(100000);
});

const testDb = process.env.TEST_DATABASE_URL;
const integration = testDb ? describe : describe.skip;
integration("HTTP and PostgreSQL integration", () => {
  let db: PrismaClient;
  let server: ReturnType<typeof createHttpServer>;
  let base: string;
  const key = "x".repeat(32);
  const secret = "y".repeat(32);
  const prefix = randomUUID();
  const payer = `investor-${prefix}`;
  const custody = `custody-${prefix}`;
  const headers = { authorization: `Bearer ${key}`, "content-type": "application/json" };
  const request = async (path: string, method = "GET", data?: object) => fetch(`${base}${path}`, { method, headers, ...(data ? { body: JSON.stringify(data) } : {}) });
  beforeAll(async () => {
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: testDb! }) });
    server = createHttpServer(new Simulator(db, 1000), key);
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(async () => { await new Promise<void>(resolve => server.close(() => resolve())); await db.$disconnect(); });

  test("expires a charge durably under the payment lock without moving money", async () => {
    const suffix = randomUUID();
    const investor = `investor-${suffix}`;
    const recipient = `custody-${suffix}`;
    await request(`/accounts/${investor}`, "PUT", { kind: "INVESTOR" });
    await request(`/accounts/${recipient}`, "PUT", { kind: "CUSTODY" });
    const input = { externalId: `expire-${suffix}`, payerAccountId: investor, recipientAccountId: recipient, amountCents: 100 };
    const charge = await (await request("/charges", "POST", input)).json() as { txid: string; expiresAt: string };
    expect(new Date(charge.expiresAt).getTime()).toBeGreaterThan(Date.now());

    // The payment must inspect the deadline after waiting for this row lock.
    let releaseLock!: () => void;
    let locked!: () => void;
    const acquired = new Promise<void>(resolve => { locked = resolve; });
    const release = new Promise<void>(resolve => { releaseLock = resolve; });
    const holder = db.$transaction(async tx => {
      await tx.$queryRaw`SELECT txid FROM charges WHERE txid = ${charge.txid}::uuid FOR UPDATE`;
      locked();
      await release;
      await tx.$executeRaw`UPDATE charges SET expires_at = timezone('UTC', clock_timestamp()) - INTERVAL '1 second' WHERE txid = ${charge.txid}::uuid`;
    });
    await acquired;
    const payment = request(`/charges/${charge.txid}/pay`, "POST", { payerAccountId: investor });
    let waiting = false;
    try {
      for (let i = 0; i < 100 && !waiting; i++) {
        const rows = await db.$queryRaw<Array<{ waiting: boolean }>>`SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock' AND query LIKE 'SELECT txid FROM charges WHERE txid%') AS waiting`;
        waiting = rows[0].waiting;
        if (!waiting) await new Promise(resolve => setTimeout(resolve, 20));
      }
    } finally {
      releaseLock();
    }
    await holder;
    const result = await payment;
    expect(waiting).toBe(true);
    expect(result.status).toBe(409);
    expect(await result.json()).toMatchObject({ code: "CHARGE_EXPIRED" });
    expect((await (await request(`/charges/${charge.txid}`)).json() as { status: string }).status).toBe("EXPIRED");
    expect((await (await request("/charges", "POST", input)).json() as { status: string }).status).toBe("EXPIRED");
    expect((await (await request(`/accounts/${investor}`)).json() as { balanceCents: number }).balanceCents).toBe(1000);
    expect((await (await request(`/accounts/${recipient}`)).json() as { balanceCents: number }).balanceCents).toBe(0);
    expect(await db.ledgerEntry.count({ where: { txid: charge.txid } })).toBe(0);
    expect(await db.webhookEvent.count({ where: { txid: charge.txid } })).toBe(0);

    const paid = await (await request("/charges", "POST", { ...input, externalId: `paid-${suffix}` })).json() as { txid: string };
    expect((await request(`/charges/${paid.txid}/pay`, "POST", { payerAccountId: investor })).status).toBe(200);
    await db.$executeRaw`UPDATE charges SET expires_at = timezone('UTC', clock_timestamp()) - INTERVAL '1 second' WHERE txid = ${paid.txid}::uuid`;
    const retry = await request(`/charges/${paid.txid}/pay`, "POST", { payerAccountId: investor });
    expect(retry.status).toBe(200);
    expect((await retry.json() as { status: string }).status).toBe("PAID");
    expect(await db.ledgerEntry.count({ where: { txid: paid.txid } })).toBe(2);
    expect(await db.webhookEvent.count({ where: { txid: paid.txid } })).toBe(1);
  }, 30000);

  test("authenticates, pays once concurrently, retries webhook, and rejects invalid payment", async () => {
    expect((await fetch(`${base}/accounts/${payer}`)).status).toBe(401);
    expect((await request(`/accounts/${payer}`, "PUT", { kind: "INVESTOR" })).status).toBe(200);
    expect((await request(`/accounts/${custody}`, "PUT", { kind: "CUSTODY" })).status).toBe(200);
    const input = { externalId: `order-${prefix}`, payerAccountId: payer, recipientAccountId: custody, amountCents: 700 };
    const create = await request("/charges", "POST", input);
    expect(create.status).toBe(200);
    const charge = await create.json() as { txid: string };
    expect((await (await request("/charges", "POST", input)).json() as { txid: string }).txid).toBe(charge.txid);
    expect((await request("/charges", "POST", { ...input, amountCents: 701 })).status).toBe(409);
    expect((await request(`/charges/${charge.txid}/pay`, "POST", { payerAccountId: "someone-else" })).status).toBe(403);
    const pays = await Promise.all(Array.from({ length: 4 }, () => request(`/charges/${charge.txid}/pay`, "POST", { payerAccountId: payer })));
    expect(pays.map(r => r.status)).toEqual([200, 200, 200, 200]);
    expect((await (await request(`/accounts/${payer}`)).json() as { balanceCents: number }).balanceCents).toBe(300);
    expect((await (await request(`/accounts/${custody}`)).json() as { balanceCents: number }).balanceCents).toBe(700);
    expect(await db.ledgerEntry.count({ where: { txid: charge.txid } })).toBe(2);
    expect(await db.webhookEvent.count({ where: { txid: charge.txid } })).toBe(1);

    const failCharge = await (await request("/charges", "POST", { ...input, externalId: `insufficient-${prefix}`, amountCents: 400 })).json() as { txid: string };
    expect((await request(`/charges/${failCharge.txid}/pay`, "POST", { payerAccountId: payer })).status).toBe(409);
    expect((await db.charge.findUniqueOrThrow({ where: { txid: failCharge.txid } })).status).toBe("PENDING");
    expect(await db.webhookEvent.count({ where: { txid: failCharge.txid } })).toBe(0);

    let received = "";
    let signature = "";
    let status = 500;
    const receiver = createServer((req, res) => {
      let requestBody = "";
      req.on("data", chunk => { requestBody += chunk.toString(); });
      req.on("end", () => {
        if (JSON.parse(requestBody).txid === charge.txid) {
          received = requestBody;
          signature = String(req.headers["x-pix-signature"]);
        }
        res.writeHead(status).end();
      });
    });
    receiver.unref();
    await new Promise<void>(resolve => receiver.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${(receiver.address() as AddressInfo).port}/webhook`;
    // Restrict the worker to this test's own outbox event so repeated runs do
    // not consume events left by other tests or independent services.
    const scopedDb = { webhookEvent: {
      findMany: (args: Parameters<typeof db.webhookEvent.findMany>[0]) => db.webhookEvent.findMany({ ...args, where: { ...args?.where, txid: charge.txid } }),
      updateMany: db.webhookEvent.updateMany.bind(db.webhookEvent),
    } } as unknown as PrismaClient;
    await deliverPending(scopedDb, url, secret);
    let event = await db.webhookEvent.findUniqueOrThrow({ where: { txid: charge.txid } });
    expect(event.deliveredAt).toBeNull();
    expect(signature).toBe(`sha256=${createHmac("sha256", secret).update(received).digest("hex")}`);
    received = "";
    status = 200;
    await db.webhookEvent.update({ where: { txid: charge.txid }, data: { nextAttempt: new Date(0) } });
    await deliverPending(scopedDb, url, secret);
    event = await db.webhookEvent.findUniqueOrThrow({ where: { txid: charge.txid } });
    expect(event.attempts).toBe(2);
    expect(event.deliveredAt).not.toBeNull();
    expect(JSON.parse(received)).toMatchObject({ txid: charge.txid, status: "PAID", amountCents: 700 });
    await new Promise<void>(resolve => receiver.close(() => resolve()));

    const competing = await Promise.all(["a", "b"].map(async suffix => (await (await request("/charges", "POST", { ...input, externalId: `race-${prefix}-${suffix}`, amountCents: 200 })).json() as { txid: string }).txid));
    const competingPayments = await Promise.all(competing.map(id => request(`/charges/${id}/pay`, "POST", { payerAccountId: payer })));
    expect(competingPayments.map(r => r.status).sort()).toEqual([200, 409]);
    expect((await (await request(`/accounts/${payer}`)).json() as { balanceCents: number }).balanceCents).toBe(100);
    expect((await (await request(`/accounts/${custody}`)).json() as { balanceCents: number }).balanceCents).toBe(900);
  }, 30000);
});
