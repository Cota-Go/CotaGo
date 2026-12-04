import { expect, test } from "@jest/globals";
import assert from "node:assert/strict";
import { generateKeyPair, exportSPKI, SignJWT } from "jose";
import { PrivyClient } from "@privy-io/node";
import { createSessionHandler } from "../src/modules/identity/http/controllers/session-controller";
import { InvalidSessionError, WalletNotReadyError } from "../src/modules/identity/application/verified-identity-provider";
import { PrivyIdentityProvider } from "../src/modules/identity/infrastructure/privy-identity-provider";
import { PrivyAuthenticationProvider } from "../src/modules/identity/infrastructure/privy-authentication-provider";
import { SyncSession } from "../src/modules/identity/application/use-cases/sync-session";
import { IdentityService } from "../src/modules/identity/application/services/identity-service";
import type { IdentityRepository } from "../src/modules/identity/application/identity-repository";

test("a rota exige Bearer e ignora identidade enviada no corpo", async () => {
  let calls = 0;
  const handler = createSessionHandler(() => ({ execute: async (token) => {
    calls++;
    assert.equal(token, "signed-token");
    return { user: { id: "user-from-provider" }, wallet: { address: "0xverified" } };
  } }));
  const unauthenticated = await handler(new Request("http://localhost/api/session", { method: "POST" }));
  assert.equal(unauthenticated.status, 401);
  assert.equal(calls, 0);
  const response = await handler(new Request("http://localhost/api/session", { method: "POST", headers: { authorization: "Bearer signed-token" }, body: JSON.stringify({ userId: "attacker", address: "0xattacker" }) }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  expect(await response.json()).toEqual({ user: { id: "user-from-provider" }, wallet: { address: "0xverified" } });
});

test("a rota trata sessão inválida, carteira pendente e erro interno sem expor dados", async () => {
  for (const [error, status] of [[new InvalidSessionError(), 401], [new WalletNotReadyError(), 409], [new Error("secret"), 503]] as const) {
    const handler = createSessionHandler(() => ({ execute: async () => { throw error; } }));
    const response = await handler(new Request("http://localhost/api/session", { method: "POST", headers: { authorization: "Bearer token" } }));
    assert.equal(response.status, status);
    assert.equal((await response.text()).includes("secret"), false);
  }
});

test("Privy valida assinatura, emissor, audiência e expiração antes de consultar carteira", async () => {
  const keys = await generateKeyPair("ES256", { extractable: true });
  const key = await exportSPKI(keys.publicKey);
  const client = new PrivyClient({ appId: "test-app", appSecret: "test-secret", jwtVerificationKey: key });
  let calls = 0;
  const address = `0x${"a".repeat(40)}`;
  const users = client.users();
  users._get = (async (id: string) => {
    calls++;
    return { id, is_guest: false, frozen_at: null, linked_accounts: [{ type: "wallet", chain_type: "ethereum", wallet_client_type: "privy", connector_type: "embedded", wallet_index: 0, user_can_sign: true, address }] };
  }) as unknown as typeof users._get;
  const provider = new PrivyIdentityProvider(client);
  const token = async (audience: string, expires: string) => new SignJWT({ sid: "session" })
    .setProtectedHeader({ alg: "ES256", typ: "JWT" }).setIssuer("privy.io").setAudience(audience)
    .setSubject("did:privy:test").setIssuedAt().setExpirationTime(expires).sign(keys.privateKey);
  assert.deepEqual(await provider.verify(await token("test-app", "1h")), { privyUserId: "did:privy:test", walletAddress: address });
  await assert.rejects(provider.verify(await token("wrong-app", "1h")), InvalidSessionError);
  await assert.rejects(provider.verify(await token("test-app", "-1s")), InvalidSessionError);
  assert.equal(calls, 1);
});

test("consulta de usuário limita espera e falha fechada quando Privy está indisponível", async () => {
  const keys = await generateKeyPair("ES256", { extractable: true });
  const client = new PrivyClient({ appId: "test-app", appSecret: "test-secret", jwtVerificationKey: await exportSPKI(keys.publicKey) });
  const users = client.users();
  const unavailable = new Error("Privy indisponível");
  let calls = 0;
  users._get = (async (id: string, options?: Parameters<typeof users._get>[1]) => {
    calls++;
    expect(id).toBe("did:privy:test");
    expect(options).toMatchObject({ timeout: 20_000, maxRetries: 0 });
    throw unavailable;
  }) as unknown as typeof users._get;
  const token = await new SignJWT({ sid: "session" })
    .setProtectedHeader({ alg: "ES256", typ: "JWT" }).setIssuer("privy.io").setAudience("test-app")
    .setSubject("did:privy:test").setIssuedAt().setExpirationTime("1h").sign(keys.privateKey);
  await expect(new PrivyAuthenticationProvider(client).verifyUser(token)).rejects.toBe(unavailable);
  expect(calls).toBe(1);
});

test("primeiro acesso e login posterior vinculam a carteira ao mesmo usuário", async () => {
  const user = { id: "local-user", privyUserId: "did:privy:test", createdAt: new Date(), updatedAt: new Date() };
  const address = `0x${"a".repeat(40)}`;
  const wallet = { id: "wallet-1", userId: user.id, address, chainType: "ethereum" as const, createdAt: new Date(), updatedAt: new Date() };
  let valid = true;
  let provisioningCalls = 0;
  const repository = { syncUserAndWallet: async (id: string, received: string) => {
    expect(id).toBe(user.privyUserId);
    expect(received).toBe(address);
    return { user, wallet };
  } } as IdentityRepository;
  const sync = new SyncSession({ verifyUser: async () => {
    if (!valid) throw new InvalidSessionError();
    return { privyUserId: user.privyUserId };
  } }, new IdentityService(repository), { ensureWallet: async () => { provisioningCalls++; return address; } });
  const first = await sync.execute("token");
  const second = await sync.execute("token");
  expect(first.user.id).toBe(second.user.id);
  expect(first.wallet.id).toBe(second.wallet.id);
  valid = false;
  await expect(sync.execute("invalid")).rejects.toBeInstanceOf(InvalidSessionError);
  expect(provisioningCalls).toBe(2);
});
