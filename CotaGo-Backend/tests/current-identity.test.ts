import { expect, test } from "@jest/globals";
import { createCurrentIdentityHandler } from "../src/modules/identity/http/current-identity-handler";
import { ReadCurrentIdentity } from "../src/modules/identity/application/read-current-identity";
import { InvalidSessionError } from "../src/modules/identity/application/verified-identity-provider";
import type { IdentityRepository } from "../src/modules/identity/application/identity-repository";

test("consultas exigem sessão e não expõem erros internos", async () => {
  const handler = createCurrentIdentityHandler(() => ({ execute: async () => { throw new InvalidSessionError(); } }), "user");
  expect((await handler(new Request("http://localhost/api/users/me"))).status).toBe(401);
  expect((await handler(new Request("http://localhost/api/users/me", { headers: { authorization: "Bearer invalid" } }))).status).toBe(401);
});

test("consulta apenas identidade e carteira do usuário autenticado", async () => {
  const owner = { id: "owner", privyUserId: "privy-owner", createdAt: new Date(), updatedAt: new Date() };
  const wallet = { id: "w1", userId: owner.id, address: `0x${"a".repeat(40)}`, chainType: "ethereum" as const, createdAt: new Date(), updatedAt: new Date() };
  const repo = {
    findUserByPrivyId: async (id: string) => id === owner.privyUserId ? owner : null,
    listWallets: async (id: string) => id === owner.id ? [wallet] : [],
  } as unknown as IdentityRepository;
  const reader = new ReadCurrentIdentity({ verifyUser: async () => ({ privyUserId: owner.privyUserId }) }, repo, { verify: async () => ({ privyUserId: owner.privyUserId, walletAddress: wallet.address }) });
  const handler = createCurrentIdentityHandler(() => reader, "wallet");
  const response = await handler(new Request("http://localhost/api/wallets/me?userId=outro", { headers: { authorization: "Bearer token" } }));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ wallet: { address: wallet.address } });
  expect(response.headers.get("cache-control")).toBe("no-store");
});

test("consulta usuário sem depender de carteira pronta", async () => {
  const user = { id: "u1", privyUserId: "privy-u1", createdAt: new Date(), updatedAt: new Date() };
  const repo = { findUserByPrivyId: async () => user } as unknown as IdentityRepository;
  const reader = new ReadCurrentIdentity(
    { verifyUser: async () => ({ privyUserId: user.privyUserId }) }, repo,
    { verify: async () => { throw new Error("carteira não deveria ser consultada"); } },
  );
  const response = await createCurrentIdentityHandler(() => reader, "user")(
    new Request("http://localhost/api/users/me", { headers: { authorization: "Bearer token" } }),
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ user: { id: user.id } });
});
