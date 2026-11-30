import { test } from "@jest/globals";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { IdentityService } from "../src/modules/identity/application/identity-service";
import { PrismaIdentityRepository } from "../src/modules/identity/infrastructure/prisma-identity-repository";
import { WalletAlreadyLinkedError, normalizeEthereumAddress } from "../src/modules/identity/domain/identity";

test("valida e normaliza endereços Ethereum", () => {
  assert.equal(normalizeEthereumAddress(`0x${"AB".repeat(20)}`), `0x${"ab".repeat(20)}`);
  assert.throws(() => normalizeEthereumAddress("0x123"));
});

test("persiste identidade, impede carteira duplicada e preserva ownership", async () => {
  const url = process.env.TEST_DATABASE_URL;
  assert.ok(url, "Configure TEST_DATABASE_URL para o PostgreSQL local de teste.");
  const parsed = new URL(url);
  assert.ok(["localhost", "127.0.0.1"].includes(parsed.hostname) && parsed.port === "55432" && parsed.pathname === "/investments", "O teste só pode usar o banco Docker local de investimentos.");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  const repo = new PrismaIdentityRepository(prisma);
  const service = new IdentityService(repo);
  const marker = `test:${randomUUID()}`;
  const address = `0x${randomBytes(20).toString("hex")}`;
  try {
    const first = await service.syncVerifiedIdentity(`${marker}:one`, address.toUpperCase().replace("0X", "0x"));
    const repeat = await service.syncVerifiedIdentity(`${marker}:one`, address);
    assert.equal(first.user.id, repeat.user.id);
    assert.equal(first.wallet.id, repeat.wallet.id);
    assert.equal(first.wallet.address, address);
    assert.equal((await repo.listWallets(first.user.id)).length, 1);
    const concurrentAddress = `0x${randomBytes(20).toString("hex")}`;
    const concurrent = await Promise.all([repo.linkWallet(first.user.id, concurrentAddress), repo.linkWallet(first.user.id, concurrentAddress)]);
    assert.equal(concurrent[0].id, concurrent[1].id);
    await assert.rejects(service.syncVerifiedIdentity(`${marker}:two`, address), WalletAlreadyLinkedError);
    const second = await repo.findUserByPrivyId(`${marker}:two`);
    assert.ok(second);
    assert.equal((await repo.listWallets(second.id)).length, 0);
    await assert.rejects(prisma.wallet.create({ data: { userId: first.user.id, chainType: "ethereum", address: address.toUpperCase() } }));
    await assert.rejects(prisma.wallet.create({ data: { userId: randomUUID(), chainType: "ethereum", address: `0x${randomBytes(20).toString("hex")}` } }));
  } finally {
    const users = await prisma.user.findMany({ where: { privyUserId: { in: [`${marker}:one`, `${marker}:two`] } }, select: { id: true } });
    await prisma.wallet.deleteMany({ where: { userId: { in: users.map((user) => user.id) } } });
    await prisma.user.deleteMany({ where: { id: { in: users.map((user) => user.id) } } });
    await prisma.$disconnect();
  }
});
