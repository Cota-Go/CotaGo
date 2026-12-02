import type { PrismaClient } from "../../../../generated/prisma/client";
import type { Order, OrderRepository, PaymentEvent } from "../application/orders";

export class PrismaOrders implements OrderRepository {
  constructor(private readonly prisma: PrismaClient) {}
  findByKey(userId: string, idempotencyKey: string) { return this.prisma.investmentOrder.findUnique({ where: { userId_idempotencyKey: { userId, idempotencyKey } } }); }
  findOwned(id: string, userId: string) { return this.prisma.investmentOrder.findFirst({ where: { id, userId } }); }
  create(order: Order) { return this.prisma.investmentOrder.create({ data: order }); }
  async setTxid(id: string, txid: string, expiresAt: Date) {
    // Repetições só podem associar a cobrança original à ordem.
    const result = await this.prisma.investmentOrder.updateMany({ where: { id, OR: [{ txid: null }, { txid }] }, data: { txid, chargeExpiresAt: expiresAt } });
    if (result.count !== 1) throw new Error("Cobrança divergente para a ordem");
    return this.prisma.investmentOrder.findUniqueOrThrow({ where: { id } });
  }
  async confirmPayment(event: PaymentEvent) {
    // O mesmo evento pode ser entregue muitas vezes. Apenas os dados congelados
    // na ordem são aceitos; a atualização é atômica e não dispara emissão.
    const result = await this.prisma.investmentOrder.updateMany({
      where: { id: event.externalId, txid: event.txid, payerAccountId: event.payerAccountId, recipientAccountId: event.recipientAccountId, amountCents: event.amountCents, status: { in: ["PENDING_PAYMENT", "PAYMENT_CONFIRMED"] } },
      data: { status: "PAYMENT_CONFIRMED" },
    });
    return result.count === 1;
  }
}
