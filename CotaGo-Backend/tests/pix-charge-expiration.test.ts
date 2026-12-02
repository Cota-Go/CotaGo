import { afterEach, expect, jest, test } from "@jest/globals";
import { PixChargeExpired, PixOperationConflict, type Order } from "../src/modules/investments/application/orders";
import { PixSimulator } from "../src/modules/investments/infrastructure/pix-simulator";
import { createOrdersHandler } from "../src/modules/investments/http/orders-controller";

afterEach(() => { jest.restoreAllMocks(); });

test("gateway diferencia cobrança vencida de outros conflitos do simulador", async () => {
  const fetchMock = jest.spyOn(globalThis, "fetch");
  fetchMock.mockResolvedValueOnce(Response.json({ code: "CHARGE_EXPIRED" }, { status: 409 }));
  fetchMock.mockResolvedValueOnce(Response.json({ error: "insufficient funds" }, { status: 409 }));
  const gateway = new PixSimulator("http://localhost:3001", "fake-key", "local");
  await expect(gateway.pay("txid", "payer")).rejects.toBeInstanceOf(PixChargeExpired);
  await expect(gateway.pay("txid", "payer")).rejects.toBeInstanceOf(PixOperationConflict);
});

test("gateway valida e converte vencimento retornado pelo simulador", async () => {
  const fetchMock = jest.spyOn(globalThis, "fetch");
  fetchMock.mockResolvedValueOnce(Response.json({ txid: "txid", expiresAt: "2026-12-03T12:00:00.000Z" }));
  fetchMock.mockResolvedValueOnce(Response.json({ txid: "txid", expiresAt: "inválido" }));
  const gateway = new PixSimulator("http://localhost:3001", "fake-key", "local");
  const order = { id: "order", payerAccountId: "payer", recipientAccountId: "custody", amountCents: 1000 } as Order;
  await expect(gateway.createCharge(order)).resolves.toEqual({ txid: "txid", expiresAt: new Date("2026-12-03T12:00:00.000Z") });
  await expect(gateway.createCharge(order)).rejects.toThrow("Vencimento inválido");
});

test("API apresenta vencimento e responde claramente ao tentar pagar cobrança vencida", async () => {
  const id = "205af1b9-d0d6-40b5-a210-d5e5e4a49eb0";
  const order = { id, quantity: 1, unitPriceCents: 1000, amountCents: 1000, status: "PENDING_PAYMENT", txid: "txid", chargeExpiresAt: new Date("2026-12-03T12:00:00Z") } as Order;
  const reader = () => ({ execute: async () => ({ user: { id } }) });
  const service = () => ({ create: async () => order, get: async () => order, pay: async (): Promise<Order> => { throw new PixChargeExpired(); } });
  const request = () => new Request("http://localhost", { headers: { Authorization: "Bearer token" } });
  const getResponse = await createOrdersHandler(reader, service, "get")(request(), id);
  expect((await getResponse.json()).order.expiresAt).toBe("2026-12-03T12:00:00.000Z");
  const payResponse = await createOrdersHandler(reader, service, "pay")(request(), id);
  expect(payResponse.status).toBe(409);
  expect(await payResponse.json()).toMatchObject({ code: "CHARGE_EXPIRED" });
});
