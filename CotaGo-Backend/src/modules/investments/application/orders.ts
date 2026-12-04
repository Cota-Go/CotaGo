import { randomUUID } from "node:crypto";

export type Order = {
  id: string; userId: string; idempotencyKey: string; quantity: number;
  investmentId?: string; investmentName?: string; investmentContractAddress?: string | null;
  unitPriceCents: number; amountCents: number; payerAccountId: string;
  recipientAccountId: string; txid: string | null; status: string;
  chargeExpiresAt: Date | null;
  paymentRequestedAt?: Date | null;
  createdAt?: Date;
  issuance?: { status: string; chainId: number | null; transactionHash: string | null } | null;
};
export type PaymentEvent = { eventId: string; type: "charge.paid"; txid: string; externalId: string; payerAccountId: string; recipientAccountId: string; amountCents: number; status: "PAID" };
export interface OrderRepository {
  findByKey(userId: string, key: string): Promise<Order | null>;
  findOwned(id: string, userId: string): Promise<Order | null>;
  listOwned(userId: string, limit: number, before?: string): Promise<Order[]>;
  create(order: Order): Promise<Order>;
  setTxid(id: string, txid: string, expiresAt: Date): Promise<Order>;
  markPaymentRequested(id: string, userId: string): Promise<void>;
  confirmPayment(event: PaymentEvent): Promise<boolean>;
}
export interface PixGateway {
  ensureAccount(id: string, kind: "INVESTOR" | "CUSTODY"): Promise<void>;
  createCharge(order: Order): Promise<{ txid: string; expiresAt: Date }>;
  pay(txid: string, payerAccountId: string): Promise<void>;
}
export class OrderConflict extends Error {}
export class OrderNotFound extends Error {}
export class PixOperationConflict extends Error {}
export class PixChargeExpired extends Error {}
export type InvestmentOffer = { id: string; name: string; unitPriceCents: number; contractAddress: string; active: boolean };
export type InvestmentResolver = (id: string) => Promise<InvestmentOffer | null>;

export async function listOrders(repo: Pick<OrderRepository, "findOwned" | "listOwned">, userId: string, limit: number, before?: string) {
  if (before && !(await repo.findOwned(before, userId))) throw new OrderNotFound();
  const orders = await repo.listOwned(userId, limit + 1, before);
  const items = orders.slice(0, limit);
  return { items, nextCursor: orders.length > limit ? items[items.length - 1].id : null };
}

export class Orders {
  constructor(private readonly repo: OrderRepository, private readonly pix: PixGateway, private readonly custodyId: string, private readonly unitPriceCents = 1000, private readonly resolveInvestment?: InvestmentResolver) {
    if (!custodyId) throw new Error("PIX_CUSTODY_ACCOUNT_ID não configurado");
    if (!Number.isSafeInteger(unitPriceCents) || unitPriceCents < 1 || unitPriceCents > 200000) throw new Error("PIX_UNIT_PRICE_CENTS inválido");
  }
  async create(userId: string, key: string, quantity: number, investmentId = 'cotago-legacy'): Promise<Order> {
    let order = await this.repo.findByKey(userId, key);
    if (order && (order.quantity !== quantity || (order.investmentId ?? 'cotago-legacy') !== investmentId)) throw new OrderConflict();
    if (!order) {
      const offer = this.resolveInvestment ? await this.resolveInvestment(investmentId) : investmentId === 'cotago-legacy' ? { id: investmentId, name: 'Fundo CotaGo', unitPriceCents: this.unitPriceCents, contractAddress: '', active: true } : null;
      if (!offer || offer.id !== investmentId || !offer.active || !Number.isSafeInteger(offer.unitPriceCents) || offer.unitPriceCents < 1 || offer.unitPriceCents > 200000 || !Number.isSafeInteger(quantity * offer.unitPriceCents) || quantity * offer.unitPriceCents > 2147483647) throw new OrderConflict();
      const candidate: Order = { id: randomUUID(), userId, idempotencyKey: key, investmentId, investmentName: offer.name, investmentContractAddress: offer.contractAddress || null, quantity, unitPriceCents: offer.unitPriceCents, amountCents: quantity * offer.unitPriceCents, payerAccountId: `investor-${userId}`, recipientAccountId: this.custodyId, txid: null, chargeExpiresAt: null, status: "PENDING_PAYMENT" };
      // A disputa por uma mesma chave é resolvida pela constraint no banco.
      try { order = await this.repo.create(candidate); }
      catch (error) {
        order = await this.repo.findByKey(userId, key);
        if (!order) throw error;
        if (order.quantity !== quantity || (order.investmentId ?? 'cotago-legacy') !== investmentId) throw new OrderConflict();
      }
    }
    if (!order.txid) {
      await this.pix.ensureAccount(order.payerAccountId, "INVESTOR");
      await this.pix.ensureAccount(order.recipientAccountId, "CUSTODY");
      const charge = await this.pix.createCharge(order);
      order = await this.repo.setTxid(order.id, charge.txid, charge.expiresAt);
    }
    return order;
  }
  async get(userId: string, id: string): Promise<Order> {
    const order = await this.repo.findOwned(id, userId);
    if (!order) throw new OrderNotFound();
    return order;
  }
  async list(userId: string, limit: number, before?: string) {
    return listOrders(this.repo, userId, limit, before);
  }
  async pay(userId: string, id: string): Promise<Order> {
    const order = await this.get(userId, id);
    if (!order.txid) throw new OrderConflict();
    if (order.status !== "PAYMENT_CONFIRMED") {
      await this.pix.pay(order.txid, order.payerAccountId);
      // O simulador aceitou o pagamento; apenas o webhook pode confirmá-lo.
      await this.repo.markPaymentRequested(id, userId);
    }
    return (await this.repo.findOwned(id, userId))!;
  }
}
