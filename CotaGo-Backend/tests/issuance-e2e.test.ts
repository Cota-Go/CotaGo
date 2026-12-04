import { readFileSync } from "node:fs";
import { randomBytes, randomUUID } from "node:crypto";
import { expect, jest, test } from "@jest/globals";
import { PrismaPg } from "@prisma/adapter-pg";
import { createPublicClient, createWalletClient, defineChain, http, parseAbi, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { PrismaClient } from "../generated/prisma/client";
import { IssuanceWorker, type IssuanceChain } from "../src/modules/investments/application/issuance-worker";
import { PrismaIssuanceRepository } from "../src/modules/investments/infrastructure/prisma-issuance-repository";
import { ViemIssuanceChain } from "../src/modules/investments/infrastructure/viem-issuance-chain";

const e2e = process.env.ISSUANCE_E2E === "1" ? test : test.skip;
jest.setTimeout(60000);

e2e("emissão em rede local sobrevive à perda da resposta e não repete cotas", async () => {
  const dbUrl = process.env.TEST_DATABASE_URL;
  if (dbUrl !== "postgresql://cotago_test:cotago_test@127.0.0.1:56432/investments_test") throw new Error("Banco de testes descartável obrigatório");
  const rpc = "http://127.0.0.1:18545";
  const chain = defineChain({ id: 31337, name: "Teste local", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [rpc] } } });
  const publicClient = createPublicClient({ chain, transport: http(rpc) });
  if (await publicClient.getChainId() !== 31337) throw new Error("Rede de testes incorreta");
  const privateKey = generatePrivateKey();
  const issuer = privateKeyToAccount(privateKey);
  const investor = privateKeyToAccount(generatePrivateKey());
  const walletClient = createWalletClient({ account: issuer, chain, transport: http(rpc) });
  const funded = await fetch(rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "hardhat_setBalance", params: [issuer.address, "0x56BC75E2D63100000"] }) });
  if (!(await funded.json() as { result?: boolean }).result) throw new Error("Não foi possível financiar conta local fictícia");
  const artifact = JSON.parse(readFileSync("../packages/contracts/artifacts/contracts/CotaGoToken.sol/CotaGoToken.json", "utf8")) as { bytecode: Hex };
  const abi = parseAbi(["constructor(address admin, address minter)", "function balanceOf(address) view returns (uint256)"]);
  const hash = await walletClient.deployContract({ abi, bytecode: artifact.bytecode, args: [issuer.address, issuer.address] });
  const deployment = await publicClient.waitForTransactionReceipt({ hash });
  if (!deployment.contractAddress) throw new Error("Contrato local não foi criado");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: dbUrl }) });
  try {
    const userId = randomUUID(); const orderId = randomUUID(); const paymentId = `0x${randomBytes(32).toString("hex")}`;
    await db.user.create({ data: { id: userId, privyUserId: `test-${userId}` } });
    await db.investmentOrder.create({ data: { id: orderId, userId, idempotencyKey: randomUUID(), quantity: 1, unitPriceCents: 1000, amountCents: 1000, payerAccountId: "investor", recipientAccountId: "custody", status: "PENDING_PAYMENT" } });
    await db.shareIssuance.create({ data: { orderId, paymentId, walletAddress: investor.address.toLowerCase(), quantity: 1 } });
    const gateway = new ViemIssuanceChain({ rpcUrl: rpc, privateKey, contractAddress: deployment.contractAddress, chainId: 31337, mode: "local", confirmations: 1 });
    let first = true;
    const unreliable: IssuanceChain = {
      prepare: item => gateway.prepare(item), observe: item => gateway.observe(item),
      broadcast: async item => { await gateway.broadcast(item); if (first) { first = false; throw new Error("resposta perdida"); } },
    };
    const repo = new PrismaIssuanceRepository(db);
    expect(await new IssuanceWorker(repo, gateway).runOnce()).toBe("idle");
    expect(await publicClient.readContract({ address: deployment.contractAddress, abi, functionName: "balanceOf", args: [investor.address] })).toBe(BigInt(0));
    await db.investmentOrder.update({ where: { id: orderId }, data: { status: "PAYMENT_CONFIRMED" } });
    await expect(new IssuanceWorker(repo, unreliable).runOnce()).rejects.toThrow("resposta perdida");
    const afterFailure = await db.shareIssuance.findUniqueOrThrow({ where: { orderId } });
    expect(afterFailure.status).toBe("SIGNED");
    expect(afterFailure.transactionHash).toMatch(/^0x[0-9a-f]{64}$/);
    await expect(gateway.observe({ ...afterFailure, walletAddress: issuer.address })).rejects.toThrow();
    expect(await new IssuanceWorker(repo, gateway).runOnce()).toBe("confirmed");
    expect((await db.shareIssuance.findUniqueOrThrow({ where: { orderId } })).status).toBe("CONFIRMED");
    expect(await publicClient.readContract({ address: deployment.contractAddress, abi, functionName: "balanceOf", args: [investor.address] })).toBe(BigInt(1));
    expect(await new IssuanceWorker(repo, gateway).runOnce()).toBe("idle");
    // Um segundo investimento usa outra instância ERC-20 e possui saldo independente.
    const secondHash = await walletClient.deployContract({ abi, bytecode: artifact.bytecode, args: [issuer.address, issuer.address] });
    const second = await publicClient.waitForTransactionReceipt({ hash: secondHash });
    if (!second.contractAddress) throw new Error('Segundo contrato não foi criado');
    await db.investment.update({ where: { id: 'estabilidade' }, data: { contractAddress: second.contractAddress, active: true } });
    const secondOrder = randomUUID();
    await db.investmentOrder.create({ data: { id: secondOrder, userId, idempotencyKey: randomUUID(), investmentId: 'estabilidade', investmentName: 'Estabilidade', investmentContractAddress: second.contractAddress, quantity: 2, unitPriceCents: 2000, amountCents: 4000, payerAccountId: 'investor', recipientAccountId: 'custody', status: 'PAYMENT_CONFIRMED' } });
    await db.shareIssuance.create({ data: { orderId: secondOrder, paymentId: `0x${randomBytes(32).toString('hex')}`, walletAddress: investor.address, quantity: 2 } });
    expect(await new IssuanceWorker(repo, gateway).runOnce()).toBe('pending');
    expect(await new IssuanceWorker(repo, gateway).runOnce()).toBe('confirmed');
    expect(await publicClient.readContract({ address: deployment.contractAddress, abi, functionName: 'balanceOf', args: [investor.address] })).toBe(BigInt(1));
    expect(await publicClient.readContract({ address: second.contractAddress, abi, functionName: 'balanceOf', args: [investor.address] })).toBe(BigInt(2));
    // Processos concorrentes não podem reservar dois nonces para o mesmo emissor.
    for (let i = 0; i < 2; i++) {
      const id = randomUUID();
      await db.investmentOrder.create({ data: { id, userId, idempotencyKey: randomUUID(), quantity: 1, unitPriceCents: 1000, amountCents: 1000, payerAccountId: "investor", recipientAccountId: "custody", status: "PAYMENT_CONFIRMED" } });
      await db.shareIssuance.create({ data: { orderId: id, paymentId: `0x${randomBytes(32).toString("hex")}`, walletAddress: investor.address.toLowerCase(), quantity: 1 } });
    }
    const attempts = await Promise.all([repo.next(), repo.next()]);
    expect(attempts.filter(result => result?.claimed)).toHaveLength(1);
    expect(await db.shareIssuance.count({ where: { status: { in: ["PREPARING", "SIGNED"] } } })).toBe(1);
  } finally { await db.$disconnect(); }
});
