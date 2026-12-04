import { createHmac } from "node:crypto";
import { expect, jest, test } from "@jest/globals";
import { Orders, OrderConflict, OrderNotFound, listOrders, type Order, type OrderRepository, type PaymentEvent, type PixGateway } from "../src/modules/investments/application/orders";
import { createPixWebhookHandler } from "../src/modules/investments/http/pix-webhook-controller";
import { createOrdersHandler, createOrderHistoryHandler } from "../src/modules/investments/http/orders-controller";
import { PixSimulator } from "../src/modules/investments/infrastructure/pix-simulator";

const userId = "205af1b9-d0d6-40b5-a210-d5e5e4a49eb0";
const key = "32940bf9-4e17-4ef8-a314-5ff4e48ce2c2";
function fixture() {
  const rows: Order[] = []; let charges = 0; let payments = 0;
  const repo: OrderRepository = {
    findByKey: async (user, k) => rows.find(o => o.userId === user && o.idempotencyKey === k) ?? null,
    findOwned: async (id, user) => rows.find(o => o.userId === user && o.id === id) ?? null,
    listOwned: async (user, limit, before) => { const own = rows.filter(o => o.userId === user).reverse(); const start = before ? own.findIndex(o => o.id === before) + 1 : 0; return own.slice(start, start + limit); },
    create: async (order) => { rows.push({ ...order, createdAt: new Date() }); return rows[rows.length - 1]; },
    setTxid: async (id, txid, expiresAt) => { const o = rows.find(r => r.id === id)!; o.txid = txid; o.chargeExpiresAt = expiresAt; return o; },
    markPaymentRequested: async (id, user) => { const order = rows.find(o => o.id === id && o.userId === user)!; order.paymentRequestedAt ??= new Date(); },
    confirmPayment: async (e) => {
      const o = rows.find(r => r.id === e.externalId && r.txid === e.txid && r.amountCents === e.amountCents && r.payerAccountId === e.payerAccountId && r.recipientAccountId === e.recipientAccountId);
      if (!o) return false; o.status = "PAYMENT_CONFIRMED"; return true;
    },
  };
  const pix: PixGateway = { ensureAccount: async () => {}, createCharge: async () => { charges++; return { txid: "test-txid", expiresAt: new Date("2030-01-01T00:00:00Z") }; }, pay: async () => { payments++; } };
  return { repo, service: new Orders(repo, pix, "custody"), counts: () => ({ charges, payments }) };
}

test("cria ordem congelada e reaproveita chave; outro usuário não pode pagar", async () => {
  const { service, counts } = fixture();
  const first = await service.create(userId, key, 2);
  expect(first).toMatchObject({ amountCents: 2000, quantity: 2, recipientAccountId: "custody", status: "PENDING_PAYMENT" });
  expect((await service.create(userId, key, 2)).id).toBe(first.id);
  expect(counts().charges).toBe(1);
  await expect(service.create(userId, key, 3)).rejects.toBeInstanceOf(OrderConflict);
  await expect(service.pay("outro-usuário", first.id)).rejects.toBeInstanceOf(OrderNotFound);
  expect(counts().payments).toBe(0);
  await service.pay(userId, first.id);
  expect(first.status).toBe("PENDING_PAYMENT");
});

test('preço e contrato pertencem ao investimento e chave não pode ser reutilizada para outro', async () => {
  const { repo } = fixture();
  const pix: PixGateway = { ensureAccount: async () => {}, createCharge: async () => ({ txid: 'test-txid', expiresAt: new Date('2030-01-01T00:00:00Z') }), pay: async () => {} };
  const service = new Orders(repo, pix, 'custody', 1000, async id => id === 'estabilidade' ? { id, name: 'Estabilidade', unitPriceCents: 2000, contractAddress: '0x0000000000000000000000000000000000000123', active: true } : null);
  const order = await service.create(userId, key, 2, 'estabilidade');
  expect(order).toMatchObject({ investmentId: 'estabilidade', investmentName: 'Estabilidade', unitPriceCents: 2000, amountCents: 4000, investmentContractAddress: '0x0000000000000000000000000000000000000123' });
  await expect(service.create(userId, key, 2, 'outro')).rejects.toBeInstanceOf(OrderConflict);
  await expect(service.create(userId, 'b61a71d1-b9fd-42d0-ae71-f23c56b98753', 1, 'inexistente')).rejects.toBeInstanceOf(OrderConflict);
});

test("pagamento aceito fica em processamento até o webhook e não regride na repetição", async () => {
  const { service, repo } = fixture();
  const order = await service.create(userId, key, 1);
  const handler = createOrdersHandler(() => ({ execute: async () => ({ user: { id: userId } }) }), () => service, "get");
  const request = () => new Request("http://localhost", { headers: { Authorization: "Bearer token" } });
  expect((await (await handler(request(), order.id)).json()).order.paymentStatus).toBe("AWAITING_PAYMENT");
  await service.pay(userId, order.id);
  expect((await (await handler(request(), order.id)).json()).order).toMatchObject({ status: "PENDING_PAYMENT", paymentStatus: "PROCESSING" });
  await repo.confirmPayment({ eventId: "event-1", type: "charge.paid", txid: order.txid!, externalId: order.id, payerAccountId: order.payerAccountId, recipientAccountId: order.recipientAccountId, amountCents: order.amountCents, status: "PAID" });
  await repo.markPaymentRequested(order.id, userId);
  expect((await (await handler(request(), order.id)).json()).order.paymentStatus).toBe("CONFIRMED");
});

test("histórico é autenticado, limitado ao proprietário e paginado sem dados internos", async () => {
  const { service } = fixture();
  const first = await service.create(userId, key, 1);
  await service.pay(userId, first.id);
  await service.create(userId, "b61a71d1-b9fd-42d0-ae71-f23c56b98753", 2);
  const other = await service.create("outro-usuário", key, 1);
  const handler = createOrderHistoryHandler(() => ({ execute: async () => ({ user: { id: userId } }) }), () => service);
  const request = (query = "", authorized = true) => new Request(`http://localhost/api/orders${query}`, { headers: authorized ? { Authorization: "Bearer token" } : {} });
  expect((await handler(request("", false))).status).toBe(401);
  expect((await handler(request("?limit=51"))).status).toBe(400);
  expect((await handler(request(`?cursor=${other.id}`))).status).toBe(404);
  const page = await (await handler(request("?limit=1"))).json();
  expect(page.items).toHaveLength(1);
  expect(page.items[0]).toMatchObject({ amountCents: 2000, paymentStatus: "AWAITING_PAYMENT" });
  expect(page.items[0]).not.toHaveProperty("txid");
  expect(page.items[0]).not.toHaveProperty("payerAccountId");
  const next = await (await handler(request(`?limit=1&cursor=${page.nextCursor}`))).json();
  expect(next.items).toHaveLength(1);
  expect(next.items[0]).toMatchObject({ id: first.id, paymentStatus: "PROCESSING" });
  expect(next.nextCursor).toBeNull();
});

test("histórico pode ser consultado sem criar cliente do simulador Pix", async () => {
  const { service, repo } = fixture();
  const order = await service.create(userId, key, 1);
  const handler = createOrderHistoryHandler(() => ({ execute: async () => ({ user: { id: userId } }) }), () => ({ list: (user, limit, before) => listOrders(repo, user, limit, before) }));
  const response = await handler(new Request("http://localhost/api/orders", { headers: { Authorization: "Bearer token" } }));
  expect(response.status).toBe(200);
  expect((await response.json()).items[0].id).toBe(order.id);
});

test("consulta não expõe a transação assinada", async () => {
  const { service } = fixture();
  const order = await service.create(userId, key, 1);
  order.issuance = { status: "SIGNED", chainId: 31337, transactionHash: "0xhash", signedTransaction: "não-expor" } as NonNullable<Order["issuance"]>;
  const handler = createOrdersHandler(() => ({ execute: async () => ({ user: { id: userId } }) }), () => service, "get");
  const response = await handler(new Request("http://localhost", { headers: { Authorization: "Bearer token" } }), order.id);
  expect(response.status).toBe(200);
  const result = await response.json();
  expect(result.order.issuance).toEqual({ status: "SIGNED", chainId: 31337, transactionHash: "0xhash" });
});

test("recibo só aparece após pagamento e emissão confirmados, sem expor dados sensíveis", async () => {
  const { service } = fixture();
  const order = await service.create(userId, key, 2);
  const handler = createOrdersHandler(() => ({ execute: async () => ({ user: { id: userId } }) }), () => service, "get");
  const read = async () => (await (await handler(new Request("http://localhost", { headers: { Authorization: "Bearer token" } }), order.id)).json()).order;
  order.issuance = { status: "CONFIRMED", chainId: 84532, transactionHash: "0xhash" };
  expect((await read()).receipt).toBeNull();
  order.status = "PAYMENT_CONFIRMED";
  order.issuance.status = "SIGNED";
  expect((await read()).receipt).toBeNull();
  order.issuance.status = "CONFIRMED";
  expect((await read()).receipt).toEqual({ paymentId: "test-txid", investmentId: 'cotago-legacy', investmentName: 'Fundo CotaGo', amountCents: 2000, quantity: 2, status: "CONFIRMED", chainId: 84532, transactionHash: "0xhash", simulated: true });
});

test("webhook rejeita assinatura inválida e dados divergentes; repetição é idempotente", async () => {
  const { service, repo } = fixture();
  const order = await service.create(userId, key, 1);
  const event: PaymentEvent = { eventId: "event-1", type: "charge.paid", txid: "test-txid", externalId: order.id, payerAccountId: order.payerAccountId, recipientAccountId: "custody", amountCents: 1000, status: "PAID" };
  const handler = createPixWebhookHandler(() => repo, () => "test-secret");
  const request = (body: PaymentEvent, secret: string) => {
    const raw = JSON.stringify(body); const signature = createHmac("sha256", secret).update(raw).digest("hex");
    return new Request("http://localhost/api/webhooks/pix", { method: "POST", body: raw, headers: { "x-pix-signature": `sha256=${signature}` } });
  };
  expect((await handler(request(event, "errado"))).status).toBe(401);
  expect((await handler(request({ ...event, amountCents: 2000 }, "test-secret"))).status).toBe(409);
  expect(order.status).toBe("PENDING_PAYMENT");
  expect((await handler(request(event, "test-secret"))).status).toBe(200);
  expect((await handler(request(event, "test-secret"))).status).toBe(200);
  expect(order.status).toBe("PAYMENT_CONFIRMED");
});

test("webhook rejeita eventos fora de ordem e adulterados antes de acessar o repositório", async () => {
  const confirmPayment = jest.fn(async () => true);
  const handler = createPixWebhookHandler(() => ({ confirmPayment }), () => "test-secret");
  const event = {
    eventId: "event-1", type: "charge.paid", txid: "test-txid", externalId: userId,
    payerAccountId: "investor", recipientAccountId: "custody", amountCents: 1000, status: "PAID",
  };
  const request = (payload: object, secret = "test-secret") => {
    const body = JSON.stringify(payload);
    const signature = createHmac("sha256", secret).update(body).digest("hex");
    return new Request("http://localhost/api/webhooks/pix", { method: "POST", body, headers: { "x-pix-signature": `sha256=${signature}` } });
  };
  expect((await handler(request(event, "wrong-secret"))).status).toBe(401);
  expect((await handler(request({ ...event, type: "charge.created", status: "PENDING" }))).status).toBe(400);
  expect((await handler(request({ ...event, status: "EXPIRED" }))).status).toBe(400);
  expect((await handler(request({ ...event, amountCents: -1000 }))).status).toBe(400);
  expect(confirmPayment).not.toHaveBeenCalled();
});

test("webhook não confirma quando cobrança, pagador ou destinatário divergem da ordem", async () => {
  const { service, repo } = fixture();
  const order = await service.create(userId, key, 1);
  const event: PaymentEvent = { eventId: "event-1", type: "charge.paid", txid: "test-txid", externalId: order.id, payerAccountId: order.payerAccountId, recipientAccountId: "custody", amountCents: 1000, status: "PAID" };
  const handler = createPixWebhookHandler(() => repo, () => "test-secret");
  for (const changed of [{ txid: "outra-cobranca" }, { payerAccountId: "outro-pagador" }, { recipientAccountId: "outra-conta" }]) {
    const body = JSON.stringify({ ...event, ...changed });
    const signature = createHmac("sha256", "test-secret").update(body).digest("hex");
    const request = new Request("http://localhost/api/webhooks/pix", { method: "POST", body, headers: { "x-pix-signature": `sha256=${signature}` } });
    expect((await handler(request)).status).toBe(409);
    expect(order.status).toBe("PENDING_PAYMENT");
  }
});

test("rota de ordem exige autenticação e não aceita valor definido pelo cliente", async () => {
  const { service } = fixture();
  const handler = createOrdersHandler(() => ({ execute: async () => ({ user: { id: userId } }) }), () => service, "create");
  expect((await handler(new Request("http://localhost", { method: "POST" }))).status).toBe(401);
  const response = await handler(new Request("http://localhost", { method: "POST", headers: { Authorization: "Bearer token", "Idempotency-Key": key }, body: JSON.stringify({ quantity: 2, amountCents: 1, recipientAccountId: "atacante" }) }));
  expect(response.status).toBe(201);
  const body = await response.json();
  expect(body.order).toMatchObject({ quantity: 2, amountCents: 2000, simulated: true });
});

test("o gateway exige HTTPS fora do ambiente local", () => {
  expect(() => new PixSimulator("http://simulador.example", "test-key", "remote")).toThrow();
  expect(() => new PixSimulator("http://127.0.0.1:3001", "test-key", "local")).not.toThrow();
  expect(() => new PixSimulator("https://simulador.example", "test-key", "remote")).not.toThrow();
  expect(() => new PixSimulator("https://user:pass@simulador.example", "test-key", "remote")).toThrow();
});

test("limita preço configurado para manter o valor máximo aceito pelo simulador", () => {
  const { repo } = fixture();
  const pix: PixGateway = { ensureAccount: async () => {}, createCharge: async () => ({ txid: "txid", expiresAt: new Date("2030-01-01T00:00:00Z") }), pay: async () => {} };
  expect(() => new Orders(repo, pix, "custody", 200001)).toThrow();
  expect(() => new Orders(repo, pix, "custody", 200000)).not.toThrow();
});
