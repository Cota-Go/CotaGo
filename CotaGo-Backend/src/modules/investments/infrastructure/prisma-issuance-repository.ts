import { Prisma, type PrismaClient } from "../../../../generated/prisma/client";
import type { IssuanceRepository, Observation, SignedIssuance } from "../application/issuance-worker";

export class PrismaIssuanceRepository implements IssuanceRepository {
  constructor(private readonly db: PrismaClient) {}

  async next() {
    const active = await this.db.shareIssuance.findFirst({ where: { status: { in: ["PREPARING", "SIGNED"] } }, include: { order: { select: { investmentContractAddress: true } } } });
    if (active) return { item: { ...active, targetContractAddress: active.order.investmentContractAddress }, claimed: false };
    const pending = await this.db.shareIssuance.findFirst({ where: { status: "PENDING", order: { status: "PAYMENT_CONFIRMED" } }, orderBy: { createdAt: "asc" }, include: { order: { select: { investmentContractAddress: true } } } });
    if (!pending) return null;
    try {
      const claimed = await this.db.shareIssuance.updateMany({ where: { orderId: pending.orderId, status: "PENDING", order: { status: "PAYMENT_CONFIRMED" } }, data: { status: "PREPARING" } });
      if (claimed.count !== 1) return null;
      return { item: { ...pending, targetContractAddress: pending.order.investmentContractAddress, status: "PREPARING" }, claimed: true };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return null;
      throw error;
    }
  }

  async releasePreparation(orderId: string) {
    await this.db.shareIssuance.updateMany({ where: { orderId, status: "PREPARING", transactionHash: null, signedTransaction: null }, data: { status: "PENDING" } });
  }

  async saveSigned(orderId: string, signed: SignedIssuance) {
    const result = await this.db.shareIssuance.updateMany({ where: { orderId, status: "PREPARING", transactionHash: null }, data: { ...signed, status: "SIGNED" } });
    if (result.count !== 1) throw new Error("Emissão não pôde ser registrada");
    const item = await this.db.shareIssuance.findUniqueOrThrow({ where: { orderId }, include: { order: { select: { investmentContractAddress: true } } } });
    return { ...item, targetContractAddress: item.order.investmentContractAddress };
  }

  async finish(orderId: string, hash: string, observation: Exclude<Observation, { kind: "pending" }>) {
    await this.db.shareIssuance.updateMany({
      where: { orderId, status: "SIGNED", transactionHash: hash },
      data: observation.kind === "confirmed" ? { status: "CONFIRMED", confirmedBlock: observation.block } : { status: "FAILED" },
    });
  }
}
