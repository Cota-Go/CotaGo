export type Issuance = {
  orderId: string; paymentId: string; walletAddress: string; quantity: number;
  status: string; chainId: number | null; contractAddress: string | null;
  targetContractAddress?: string | null;
  issuerAddress: string | null; transactionHash: string | null; signedTransaction: string | null;
};
export type SignedIssuance = { chainId: number; contractAddress: string; issuerAddress: string; transactionHash: string; signedTransaction: string };
export type Observation = { kind: "pending" } | { kind: "confirmed"; block: bigint } | { kind: "reverted" };
export interface IssuanceRepository {
  next(): Promise<{ item: Issuance; claimed: boolean } | null>;
  releasePreparation(orderId: string): Promise<void>;
  saveSigned(orderId: string, signed: SignedIssuance): Promise<Issuance>;
  finish(orderId: string, hash: string, observation: Exclude<Observation, { kind: "pending" }>): Promise<void>;
}
export interface IssuanceChain {
  prepare(item: Issuance): Promise<SignedIssuance>;
  broadcast(item: Issuance): Promise<void>;
  observe(item: Issuance): Promise<Observation>;
}

// Falhas mantêm PREPARING ou SIGNED: não se assina uma segunda transação automaticamente.
export class IssuanceWorker {
  constructor(private readonly repository: IssuanceRepository, private readonly chain: IssuanceChain) {}

  async runOnce(): Promise<"idle" | "blocked" | "pending" | "confirmed" | "reverted"> {
    const next = await this.repository.next();
    if (!next) return "idle";
    let item = next.item;
    if (item.status === "PREPARING") {
      if (!next.claimed) return "blocked";
      let signed: SignedIssuance;
      try { signed = await this.chain.prepare(item); }
      catch (error) {
        // prepare nunca envia à rede; uma falha explícita pode retornar à fila.
        await this.repository.releasePreparation(item.orderId);
        throw error;
      }
      item = await this.repository.saveSigned(item.orderId, signed);
    }
    if (item.status !== "SIGNED" || !item.transactionHash || !item.signedTransaction) throw new Error("Registro de emissão inconsistente");
    // Reenvios da mesma transação assinada preservam hash e nonce.
    const observed = await this.chain.observe(item);
    if (observed.kind !== "pending") {
      await this.repository.finish(item.orderId, item.transactionHash, observed);
      return observed.kind;
    }
    await this.chain.broadcast(item);
    return "pending";
  }
}
