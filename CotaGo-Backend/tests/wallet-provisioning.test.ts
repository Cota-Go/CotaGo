import { expect, test } from "@jest/globals";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import type { PrivyClient } from "@privy-io/node";
import { PrismaClient } from "../generated/prisma/client";
import { PrivyWalletProvisioner } from "../src/modules/identity/infrastructure/privy-wallet-provisioner";

test("reserva única, retries com a mesma chave e reconciliação após falha", async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("Configure TEST_DATABASE_URL para o Docker local.");
  const parsed = new URL(url);
  if (!["localhost", "127.0.0.1"].includes(parsed.hostname) || !((parsed.port === "55432" && parsed.pathname === "/investments") || (parsed.port === "56432" && parsed.pathname === "/investments_test"))) throw new Error("Banco de teste inválido.");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  const id = `test:${randomUUID()}`;
  const address = `0x${"a".repeat(40)}`;
  const wallet = { type: "wallet", chain_type: "ethereum", wallet_client_type: "privy", connector_type: "embedded", wallet_index: 0, user_can_sign: true, address };
  let created = false;
  let attempts = 0;
  const keys: string[] = [];
  let entered!: () => void;
  let release!: () => void;
  const started = new Promise<void>((resolve) => { entered = resolve; });
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const users = {
    _get: async () => ({ id, is_guest: false, frozen_at: null, linked_accounts: created ? [wallet] : [] }),
    pregenerateWallets: async (_id: string, _body: unknown, opts: { headers: Record<string, string> }) => {
      attempts++;
      keys.push(opts.headers["privy-idempotency-key"]);
      entered();
      await gate;
      created = true;
      throw new Error("conexão interrompida depois da criação");
    },
  };
  const client = { users: () => users } as unknown as PrivyClient;
  const provisioner = new PrivyWalletProvisioner(client, prisma);
  try {
    const first = provisioner.ensureWallet(id);
    await started;
    await expect(provisioner.ensureWallet(id)).rejects.toThrow();
    release();
    await expect(first).rejects.toThrow("conexão interrompida");
    expect(await provisioner.ensureWallet(id)).toBe(address);
    expect(attempts).toBe(1);
    const operation = await prisma.walletProvisioning.findUniqueOrThrow({ where: { privyUserId: id } });
    expect(keys).toEqual([operation.key]);
    expect(operation.lockOwner).toBeNull();
  } finally {
    release();
    await prisma.walletProvisioning.deleteMany({ where: { privyUserId: id } });
    await prisma.$disconnect();
  }
}, 15000);

test("reutiliza chave após falha sem carteira criada", async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("Configure TEST_DATABASE_URL.");
  const parsed = new URL(url);
  if (!["localhost", "127.0.0.1"].includes(parsed.hostname) || !((parsed.port === "55432" && parsed.pathname === "/investments") || (parsed.port === "56432" && parsed.pathname === "/investments_test"))) throw new Error("Banco de teste inválido.");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  const id = `test:${randomUUID()}`;
  const keys: string[] = [];
  const client = { users: () => ({
    _get: async () => ({ id, is_guest: false, frozen_at: null, linked_accounts: [] }),
    pregenerateWallets: async (_id: string, _body: unknown, options: { headers: Record<string, string> }) => { keys.push(options.headers["privy-idempotency-key"]); throw new Error("rede"); },
  }) } as unknown as PrivyClient;
  try {
    const service = new PrivyWalletProvisioner(client, prisma);
    await expect(service.ensureWallet(id)).rejects.toThrow();
    await expect(service.ensureWallet(id)).rejects.toThrow();
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
  } finally {
    await prisma.walletProvisioning.deleteMany({ where: { privyUserId: id } });
    await prisma.$disconnect();
  }
});

test("não cria carteira com operação incerta após 23 horas", async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("Configure TEST_DATABASE_URL.");
  const parsed = new URL(url);
  if (!["localhost", "127.0.0.1"].includes(parsed.hostname) || !((parsed.port === "55432" && parsed.pathname === "/investments") || (parsed.port === "56432" && parsed.pathname === "/investments_test"))) throw new Error("Banco de teste inválido.");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  const id = `test:${randomUUID()}`;
  let calls = 0;
  const client = { users: () => ({
    _get: async () => ({ id, is_guest: false, frozen_at: null, linked_accounts: [] }),
    pregenerateWallets: async () => { calls++; throw new Error("não deveria chamar"); },
  }) } as unknown as PrivyClient;
  try {
    await prisma.walletProvisioning.create({ data: { privyUserId: id, createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000) } });
    await expect(new PrivyWalletProvisioner(client, prisma).ensureWallet(id)).rejects.toThrow();
    expect(calls).toBe(0);
  } finally {
    await prisma.walletProvisioning.deleteMany({ where: { privyUserId: id } });
    await prisma.$disconnect();
  }
});
