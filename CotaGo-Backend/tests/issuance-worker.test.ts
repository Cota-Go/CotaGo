import { expect, jest, test } from "@jest/globals";
import { IssuanceWorker, type Issuance, type IssuanceChain, type IssuanceRepository, type SignedIssuance } from "../src/modules/investments/application/issuance-worker";
import { ViemIssuanceChain } from "../src/modules/investments/infrastructure/viem-issuance-chain";

const pending: Issuance = { orderId: "order", paymentId: `0x${"a".repeat(64)}`, walletAddress: `0x${"b".repeat(40)}`, quantity: 1, status: "PREPARING", chainId: null, contractAddress: null, issuerAddress: null, transactionHash: null, signedTransaction: null };
const signed: SignedIssuance = { chainId: 31337, contractAddress: `0x${"c".repeat(40)}`, issuerAddress: `0x${"d".repeat(40)}`, transactionHash: `0x${"e".repeat(64)}`, signedTransaction: "0x1234" };
function setup(next: { item: Issuance; claimed: boolean } | null) {
  const repo = { next: jest.fn<IssuanceRepository["next"]>().mockResolvedValue(next), releasePreparation: jest.fn<IssuanceRepository["releasePreparation"]>().mockResolvedValue(undefined), saveSigned: jest.fn<IssuanceRepository["saveSigned"]>().mockResolvedValue({ ...pending, ...signed, status: "SIGNED" }), finish: jest.fn<IssuanceRepository["finish"]>().mockResolvedValue(undefined) };
  const chain = { prepare: jest.fn<IssuanceChain["prepare"]>().mockResolvedValue(signed), broadcast: jest.fn<IssuanceChain["broadcast"]>().mockResolvedValue(undefined), observe: jest.fn<IssuanceChain["observe"]>().mockResolvedValue({ kind: "pending" }) };
  return { repo, chain, worker: new IssuanceWorker(repo, chain) };
}
test("persiste a transação assinada antes do envio", async () => {
  const { worker, repo, chain } = setup({ item: pending, claimed: true });
  expect(await worker.runOnce()).toBe("pending");
  expect(repo.saveSigned).toHaveBeenCalledWith("order", signed);
  expect(repo.saveSigned.mock.invocationCallOrder[0]).toBeLessThan(chain.broadcast.mock.invocationCallOrder[0]);
});
test("falha ao persistir impede envio", async () => {
  const { worker, repo, chain } = setup({ item: pending, claimed: true });
  repo.saveSigned.mockRejectedValue(new Error("db indisponível"));
  await expect(worker.runOnce()).rejects.toThrow();
  expect(chain.broadcast).not.toHaveBeenCalled();
  expect(repo.releasePreparation).not.toHaveBeenCalled();
});
test("falha de rede antes da assinatura devolve a emissão à fila", async () => {
  const { worker, repo, chain } = setup({ item: pending, claimed: true });
  chain.prepare.mockRejectedValue(new Error("RPC indisponível"));
  await expect(worker.runOnce()).rejects.toThrow();
  expect(repo.releasePreparation).toHaveBeenCalledWith("order");
  expect(chain.broadcast).not.toHaveBeenCalled();
});
test("retoma a mesma transação sem assinar de novo", async () => {
  const item = { ...pending, ...signed, status: "SIGNED" };
  const { worker, chain } = setup({ item, claimed: false });
  expect(await worker.runOnce()).toBe("pending");
  expect(chain.prepare).not.toHaveBeenCalled();
  expect(chain.broadcast).toHaveBeenCalledWith(item);
});
test("PREPARING de outro processo permanece bloqueado", async () => {
  const { worker, chain } = setup({ item: pending, claimed: false });
  expect(await worker.runOnce()).toBe("blocked");
  expect(chain.prepare).not.toHaveBeenCalled();
  expect(chain.broadcast).not.toHaveBeenCalled();
});
test("confirma somente depois de observar a confirmação on-chain", async () => {
  const item = { ...pending, ...signed, status: "SIGNED" };
  const { worker, repo, chain } = setup({ item, claimed: false });
  chain.observe.mockResolvedValue({ kind: "confirmed", block: BigInt(42) });
  expect(await worker.runOnce()).toBe("confirmed");
  expect(repo.finish).toHaveBeenCalledWith("order", signed.transactionHash, { kind: "confirmed", block: BigInt(42) });
  expect(chain.broadcast).not.toHaveBeenCalled();
});
test("transação rejeitada é registrada como falha sem retransmitir ou confirmar", async () => {
  const item = { ...pending, ...signed, status: "SIGNED" };
  const { worker, repo, chain } = setup({ item, claimed: false });
  chain.observe.mockResolvedValue({ kind: "reverted" });
  expect(await worker.runOnce()).toBe("reverted");
  expect(repo.finish).toHaveBeenCalledWith("order", signed.transactionHash, { kind: "reverted" });
  expect(chain.broadcast).not.toHaveBeenCalled();
});
test("recusa mainnet e RPC local fora do ambiente local", () => {
  const base = { rpcUrl: "https://example.invalid", privateKey: `0x${"1".repeat(64)}`, contractAddress: `0x${"2".repeat(40)}`, chainId: 1, mode: "local", confirmations: 1 };
  expect(() => new ViemIssuanceChain(base)).toThrow("Rede de emissão não permitida");
  expect(() => new ViemIssuanceChain({ ...base, rpcUrl: "http://127.0.0.1:8545", chainId: 31337, mode: "remote" })).toThrow("Rede de emissão não permitida");
});
