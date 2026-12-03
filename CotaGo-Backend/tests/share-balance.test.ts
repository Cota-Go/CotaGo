import { expect, jest, test } from "@jest/globals";
import { createShareBalanceHandler } from "../src/modules/investments/http/share-balance-handler";
import { InvalidSessionError } from "../src/modules/identity/application/verified-identity-provider";

const address = "0x0000000000000000000000000000000000000123";
const request = (token?: string) => new Request("http://localhost/api/wallets/me/shares?address=0xattacker", { headers: token ? { Authorization: `Bearer ${token}` } : {} });

test("consulta somente a carteira verificada pelo servidor", async () => {
  const execute = jest.fn(async () => ({ wallet: { address } }));
  const balance = jest.fn(async (_address: string) => "14");
  const handler = createShareBalanceHandler(() => ({ execute }), balance);
  const response = await handler(request("token"));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ quantity: "14", network: "base-sepolia", simulated: true });
  expect(balance).toHaveBeenCalledWith(address);
  expect(response.headers.get("cache-control")).toBe("no-store");
});

test("rejeita requisição sem token antes de consultar saldo", async () => {
  const balance = jest.fn(async () => "0");
  const response = await createShareBalanceHandler(() => ({ execute: async () => ({ wallet: { address } }) }), balance)(request());
  expect(response.status).toBe(401);
  expect(balance).not.toHaveBeenCalled();
});

test("trata sessão inválida, carteira ausente e RPC indisponível sem exibir detalhes", async () => {
  const invalid = createShareBalanceHandler(() => ({ execute: async () => { throw new InvalidSessionError(); } }), async () => "0");
  const missing = createShareBalanceHandler(() => ({ execute: async () => ({ wallet: null }) }), async () => "0");
  const unavailable = createShareBalanceHandler(() => ({ execute: async () => ({ wallet: { address } }) }), async () => { throw new Error("segredo de teste"); });
  expect((await invalid(request("token"))).status).toBe(401);
  expect((await missing(request("token"))).status).toBe(404);
  const response = await unavailable(request("token"));
  expect(response.status).toBe(503);
  expect(JSON.stringify(await response.json())).not.toContain("segredo de teste");
});
