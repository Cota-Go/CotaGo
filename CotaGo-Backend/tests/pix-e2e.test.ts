import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { expect, jest, test } from "@jest/globals";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { Orders } from "../src/modules/investments/application/orders";
import { PrismaOrders } from "../src/modules/investments/infrastructure/prisma-orders";
import { PixSimulator } from "../src/modules/investments/infrastructure/pix-simulator";
import { createOrdersHandler, createOrderHistoryHandler } from "../src/modules/investments/http/orders-controller";
import { createPixWebhookHandler } from "../src/modules/investments/http/pix-webhook-controller";

// Opt-in: only disposable databases and a simulator started with these test credentials.
const e2e = process.env.PIX_E2E === "1" ? test : test.skip;
const apiKey = "test-api-key-0123456789-0123456789";
const webhookSecret = "test-webhook-secret-0123456789abcdef";
jest.setTimeout(30000);

e2e("ordem HTTP e simulador real confirmam webhook sem débito duplicado ou saldo negativo", async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (url !== "postgresql://cotago_test:cotago_test@127.0.0.1:56432/investments_test") throw new Error("E2E exige banco de testes isolado 56432");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  const userId = randomUUID(); const otherId = randomUUID(); const custody = `custody-${randomUUID()}`;
  await prisma.user.create({ data: { id: userId, privyUserId: `e2e-${userId}` } });
  const walletAddress = `0x${userId.replaceAll("-", "").padEnd(40, "0")}`;
  await prisma.wallet.create({ data: { userId, chainType: "ethereum", address: walletAddress } });
  const repo = new PrismaOrders(prisma);
  const orders = new Orders(repo, new PixSimulator("http://127.0.0.1:3101", apiKey, "local"), custody);
  // The identity provider is deliberately fake; this test does not exercise Privy.
  const reader = () => ({ execute: async (token: string) => ({ user: { id: token === "owner-test-token" ? userId : otherId } }) });
  const create = createOrdersHandler(reader, () => orders, "create");
  const get = createOrdersHandler(reader, () => orders, "get");
  const pay = createOrdersHandler(reader, () => orders, "pay");
  const history = createOrderHistoryHandler(reader, () => orders);
  const webhook = createPixWebhookHandler(() => repo, () => webhookSecret);
  let received: { body: string; signature: string } | undefined;
  let captured: { body: string; signature: string } | undefined;
  let targetOrderId: string | undefined;
  let releaseWebhook!: () => void;
  const webhookGate = new Promise<void>(resolve => { releaseWebhook = resolve; });
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = []; for await (const chunk of req) chunks.push(Buffer.from(chunk));
    const body = Buffer.concat(chunks).toString("utf8");
    const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
    const request = new Request(`http://127.0.0.1:3100${req.url}`, { method: req.method, headers, ...(body ? { body } : {}) });
    let response: Response;
    const match = /^\/api\/orders\/([^/]+)(\/pay)?$/.exec(req.url ?? "");
    if (req.url === "/api/webhooks/pix") {
      if (targetOrderId && JSON.parse(body).externalId === targetOrderId && !headers.has("x-test-replay")) {
        captured = { body, signature: headers.get("x-pix-signature") ?? "" };
        await webhookGate;
      }
      response = await webhook(request);
      if (response.status === 200 && targetOrderId && JSON.parse(body).externalId === targetOrderId) received = { body, signature: headers.get("x-pix-signature") ?? "" };
    }
    else if (req.url?.startsWith("/api/orders") && !match && req.method === "GET") response = await history(request);
    else if (req.url === "/api/orders") response = await create(request);
    else if (match) response = match[2] ? await pay(request, match[1]) : await get(request, match[1]);
    else response = new Response(null, { status: 404 });
    res.writeHead(response.status, { "content-type": "application/json" }); res.end(await response.text());
  });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(3100, "127.0.0.1", resolve); });
  const base = "http://127.0.0.1:3100"; const auth = { Authorization: "Bearer owner-test-token", "Content-Type": "application/json" };
  const account = async (id: string) => (await fetch(`http://127.0.0.1:3101/accounts/${id}`, { headers: { Authorization: `Bearer ${apiKey}` } })).json() as Promise<{ balanceCents: number }>;
  try {
    const key = randomUUID();
    const requestOrder = (quantity: number, orderKey: string) => fetch(`${base}/api/orders`, { method: "POST", headers: { ...auth, "Idempotency-Key": orderKey }, body: JSON.stringify({ quantity }) });
    const response = await requestOrder(1, key); expect(response.status).toBe(201);
    const { order } = await response.json() as { order: { id: string; txid: string; status: string } };
    targetOrderId = order.id;
    expect(await prisma.shareIssuance.findUnique({ where: { orderId: order.id } })).toBeNull();
    const retry = await (await requestOrder(1, key)).json() as { order: { id: string; txid: string } };
    expect(retry.order).toMatchObject({ id: order.id, txid: order.txid });
    expect((await fetch(`${base}/api/orders/${order.id}`, { headers: { Authorization: "Bearer other-test-token" } })).status).toBe(404);
    const investorId = `investor-${userId}`; const before = await account(investorId); const custodyBefore = await account(custody);
    expect((await fetch(`${base}/api/orders/${order.id}/pay`, { method: "POST", headers: auth })).status).toBe(200);
    const processing = await (await fetch(`${base}/api/orders/${order.id}`, { headers: auth })).json() as { order: { paymentStatus: string; status: string } };
    expect(processing.order).toMatchObject({ paymentStatus: "PROCESSING", status: "PENDING_PAYMENT" });
    expect(await prisma.shareIssuance.findUnique({ where: { orderId: order.id } })).toBeNull();
    const historyResult = await (await fetch(`${base}/api/orders?limit=1`, { headers: auth })).json() as { items: Array<Record<string, unknown>> };
    expect(historyResult.items[0]).toMatchObject({ id: order.id, amountCents: 1000, paymentStatus: "PROCESSING" });
    expect(historyResult.items[0]).not.toHaveProperty("txid");
    const otherHistory = await (await fetch(`${base}/api/orders`, { headers: { Authorization: "Bearer other-test-token" } })).json() as { items: unknown[] };
    expect(otherHistory.items).toHaveLength(0);
    expect((await fetch(`${base}/api/orders/${order.id}/pay`, { method: "POST", headers: auth })).status).toBe(200);
    const captureDeadline = Date.now() + 15000;
    while (!captured && Date.now() < captureDeadline) await new Promise(resolve => setTimeout(resolve, 100));
    expect(captured).toBeDefined();
    const initialReplay = () => fetch(`${base}/api/webhooks/pix`, { method: "POST", headers: { "content-type": "application/json", "x-pix-signature": captured!.signature, "x-test-replay": "1" }, body: captured!.body });
    expect((await Promise.all([initialReplay(), initialReplay()])).map(response => response.status)).toEqual([200, 200]);
    expect(await prisma.shareIssuance.count({ where: { orderId: order.id } })).toBe(1);
    releaseWebhook();
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline && (!received || (await prisma.investmentOrder.findUniqueOrThrow({ where: { id: order.id } })).status !== "PAYMENT_CONFIRMED")) await new Promise(resolve => setTimeout(resolve, 250));
    expect((await prisma.investmentOrder.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PAYMENT_CONFIRMED");
    // Reinicia o servidor HTTP e repete o evento sobre o mesmo banco durável.
    await new Promise<void>(resolve => server.close(() => resolve()));
    await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(3100, "127.0.0.1", resolve); });
    expect((await initialReplay()).status).toBe(200);
    expect(await prisma.shareIssuance.count({ where: { orderId: order.id } })).toBe(1);
    const confirmed = await (await fetch(`${base}/api/orders/${order.id}`, { headers: auth })).json() as { order: { paymentStatus: string } };
    expect(confirmed.order.paymentStatus).toBe("CONFIRMED");
    expect((await account(investorId)).balanceCents).toBe(before.balanceCents - 1000);
    expect((await account(custody)).balanceCents).toBe(custodyBefore.balanceCents + 1000);
    expect(received).toBeDefined();
    // Duas entregas concorrentes repetem o evento já confirmado no banco.
    const replay = () => fetch(`${base}/api/webhooks/pix`, { method: "POST", headers: { "content-type": "application/json", "x-pix-signature": received!.signature }, body: received!.body });
    const concurrentReplays = await Promise.all([replay(), replay()]);
    expect(concurrentReplays.map(response => response.status)).toEqual([200, 200]);
    expect((await prisma.investmentOrder.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PAYMENT_CONFIRMED");
    const issuance = await prisma.shareIssuance.findUniqueOrThrow({ where: { orderId: order.id } });
    expect(issuance).toMatchObject({ walletAddress, quantity: 1, status: "PENDING" });
    expect(issuance.paymentId).toMatch(/^0x[0-9a-f]{64}$/);
    expect(await prisma.shareIssuance.count({ where: { orderId: order.id } })).toBe(1);
    const publicResult = await (await fetch(`${base}/api/orders/${order.id}`, { headers: auth })).json() as { order: { issuance: Record<string, unknown> } };
    expect(publicResult.order.issuance).toEqual({ status: "PENDING", chainId: null, transactionHash: null });
    expect(publicResult.order.issuance).not.toHaveProperty("signedTransaction");
    expect((await account(investorId)).balanceCents).toBe(before.balanceCents - 1000);
    expect((await account(custody)).balanceCents).toBe(custodyBefore.balanceCents + 1000);
    const expensive = await (await requestOrder(100, randomUUID())).json() as { order: { id: string } };
    expect((await fetch(`${base}/api/orders/${expensive.order.id}/pay`, { method: "POST", headers: auth })).status).toBe(409);
    expect((await account(investorId)).balanceCents).toBe(before.balanceCents - 1000);
    expect((await prisma.investmentOrder.findUniqueOrThrow({ where: { id: expensive.order.id } })).status).toBe("PENDING_PAYMENT");
    expect(await prisma.shareIssuance.findUnique({ where: { orderId: expensive.order.id } })).toBeNull();
    const firstPage = await (await fetch(`${base}/api/orders?limit=1`, { headers: auth })).json() as { items: Array<{ id: string }>; nextCursor: string };
    expect(firstPage.items[0].id).toBe(expensive.order.id);
    const secondPage = await (await fetch(`${base}/api/orders?limit=1&cursor=${firstPage.nextCursor}`, { headers: auth })).json() as { items: Array<{ id: string }>; nextCursor: string | null };
    expect(secondPage.items[0].id).toBe(order.id);
    expect(secondPage.nextCursor).toBeNull();
    // Sem carteira associada, não confirma parcialmente o pagamento nem agenda emissão.
    const noWalletUser = randomUUID(); const noWalletOrder = randomUUID(); const missingWalletTxid = randomUUID();
    await prisma.user.create({ data: { id: noWalletUser, privyUserId: `e2e-${noWalletUser}` } });
    await prisma.investmentOrder.create({ data: {
      id: noWalletOrder, userId: noWalletUser, idempotencyKey: randomUUID(), quantity: 1,
      unitPriceCents: 1000, amountCents: 1000, payerAccountId: "test-payer", recipientAccountId: "test-custody", txid: missingWalletTxid,
    } });
    await expect(repo.confirmPayment({ eventId: randomUUID(), type: "charge.paid", status: "PAID", externalId: noWalletOrder, txid: missingWalletTxid, payerAccountId: "test-payer", recipientAccountId: "test-custody", amountCents: 1000 })).rejects.toThrow();
    expect((await prisma.investmentOrder.findUniqueOrThrow({ where: { id: noWalletOrder } })).status).toBe("PENDING_PAYMENT");
    expect(await prisma.shareIssuance.findUnique({ where: { orderId: noWalletOrder } })).toBeNull();
  } finally {
    releaseWebhook();
    await new Promise<void>(resolve => server.close(() => resolve()));
    await prisma.$disconnect();
  }
});
