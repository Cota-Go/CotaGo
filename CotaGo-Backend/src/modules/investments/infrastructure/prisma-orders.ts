import { createHash } from "node:crypto";
import type { PrismaClient } from "../../../../generated/prisma/client";
import type { Order, OrderRepository, PaymentEvent } from "../application/orders";

export class PrismaOrders implements OrderRepository {
  constructor(private readonly prisma: PrismaClient) {}
  findByKey(userId: string, idempotencyKey: string) { return this.prisma.investmentOrder.findUnique({ where: { userId_idempotencyKey: { userId, idempotencyKey } }, include: { issuance: { select: { status: true, chainId: true, transactionHash: true } } } }); }
  findOwned(id: string, userId: string) { return this.prisma.investmentOrder.findFirst({ where: { id, userId }, include: { issuance: { select: { status: true, chainId: true, transactionHash: true } } } }); }
  listOwned(userId: string, limit: number, before?: string) {
    return this.prisma.investmentOrder.findMany({
      where: { userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: limit,
      ...(before ? { cursor: { id: before }, skip: 1 } : {}),
      include: { issuance: { select: { status: true, chainId: true, transactionHash: true } } },
    });
  }
  async markPaymentRequested(id: string, userId: string) {
    await this.prisma.investmentOrder.updateMany({ where: { id, userId, paymentRequestedAt: null }, data: { paymentRequestedAt: new Date() } });
  }
  create({ issuance: _issuance, ...order }: Order) { return this.prisma.investmentOrder.create({ data: order }); }
  async setTxid(id: string, txid: string, expiresAt: Date) {
    // Repetições só podem associar a cobrança original à ordem.
    const result = await this.prisma.investmentOrder.updateMany({ where: { id, OR: [{ txid: null }, { txid }] }, data: { txid, chargeExpiresAt: expiresAt } });
    if (result.count !== 1) throw new Error("Cobrança divergente para a ordem");
    return this.prisma.investmentOrder.findUniqueOrThrow({ where: { id } });
  }
  async confirmPayment(event: PaymentEvent) {
    // A confirmação e o registro de trabalho são atômicos. Não há RPC nesta transação.
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.investmentOrder.updateMany({
        where: { id: event.externalId, txid: event.txid, payerAccountId: event.payerAccountId, recipientAccountId: event.recipientAccountId, amountCents: event.amountCents, status: { in: ["PENDING_PAYMENT", "PAYMENT_CONFIRMED"] } },
        data: { status: "PAYMENT_CONFIRMED" },
      });
      if (result.count !== 1) return false;
      const existing = await tx.shareIssuance.findUnique({ where: { orderId: event.externalId } });
      if (existing) return true;
      const order = await tx.investmentOrder.findUniqueOrThrow({ where: { id: event.externalId } });
      const wallet = await tx.wallet.findUnique({ where: { userId_chainType: { userId: order.userId, chainType: "ethereum" } } });
      if (!wallet) throw new Error("Carteira associada não encontrada");
      const paymentId = `0x${createHash("sha256").update(`cotago:pix:${order.id}:${event.txid}`, "utf8").digest("hex")}`;
      await tx.shareIssuance.create({ data: { orderId: order.id, paymentId, walletAddress: wallet.address, quantity: order.quantity } });
      return true;
    });
  }
}
