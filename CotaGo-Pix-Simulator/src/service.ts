import { randomUUID } from "node:crypto";
import { PrismaClient } from "../generated/prisma/client";

export class ServiceError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message); }
}
export type ChargeInput = { externalId: string; payerAccountId: string; recipientAccountId: string; amountCents: number };
export const validId = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9:_-]{1,128}$/.test(value);

export class Simulator {
  constructor(private db: PrismaClient, private initialBalanceCents: number) {}
  async account(id: string, kind: "INVESTOR" | "CUSTODY") {
    const account = await this.db.account.upsert({ where: { id }, create: { id, kind, balanceCents: kind === "INVESTOR" ? this.initialBalanceCents : 0 }, update: {} });
    if (account.kind !== kind) throw new ServiceError(409, "Account kind differs");
    return account;
  }
  async getAccount(id: string) {
    const account = await this.db.account.findUnique({ where: { id } });
    if (!account) throw new ServiceError(404, "Account not found");
    return account;
  }
  async createCharge(input: ChargeInput) {
    if (!validId(input.externalId) || !validId(input.payerAccountId) || !validId(input.recipientAccountId) || input.payerAccountId === input.recipientAccountId || !Number.isInteger(input.amountCents) || input.amountCents <= 0 || input.amountCents > 2000000000) throw new ServiceError(400, "Invalid charge");
    const existing = await this.db.charge.findUnique({ where: { externalId: input.externalId } });
    if (existing) return this.match(await this.getCharge(existing.txid), input);
    const accounts = await this.db.account.findMany({ where: { id: { in: [input.payerAccountId, input.recipientAccountId] } } });
    if (accounts.find(a => a.id === input.payerAccountId)?.kind !== "INVESTOR" || accounts.find(a => a.id === input.recipientAccountId)?.kind !== "CUSTODY") throw new ServiceError(400, "Invalid payer or recipient");
    try { return await this.db.charge.create({ data: input }); }
    catch (error) {
      const charge = await this.db.charge.findUnique({ where: { externalId: input.externalId } });
      if (charge) return this.match(await this.getCharge(charge.txid), input);
      throw error;
    }
  }
  private match<T extends ChargeInput>(existing: T, input: ChargeInput): T {
    if (existing.payerAccountId !== input.payerAccountId || existing.recipientAccountId !== input.recipientAccountId || existing.amountCents !== input.amountCents) throw new ServiceError(409, "Idempotency conflict");
    return existing;
  }
  async getCharge(txid: string) {
    // Serialize with payment's row lock and never expire a paid charge.
    await this.db.$executeRaw`UPDATE charges SET status = 'EXPIRED' WHERE txid = ${txid}::uuid AND status = 'PENDING' AND expires_at <= timezone('UTC', clock_timestamp())`;
    const charge = await this.db.charge.findUnique({ where: { txid } });
    if (!charge) throw new ServiceError(404, "Charge not found");
    return charge;
  }
  async pay(txid: string, payerAccountId: string) {
    const result = await this.db.$transaction(async tx => {
      // Serialize retries on this charge before touching account balances.
      const locked = await tx.$queryRaw<Array<{ txid: string }>>`SELECT txid FROM charges WHERE txid = ${txid}::uuid FOR UPDATE`;
      if (!locked.length) throw new ServiceError(404, "Charge not found");
      const charge = await tx.charge.findUniqueOrThrow({ where: { txid } });
      if (charge.payerAccountId !== payerAccountId) throw new ServiceError(403, "Incorrect payer");
      if (charge.status === "PAID") return { charge, expired: false };
      if (charge.status === "EXPIRED") return { charge, expired: true };
      // The deadline may pass while this transaction waits for the row lock.
      const [deadline] = await tx.$queryRaw<Array<{ expired: boolean }>>`SELECT expires_at <= timezone('UTC', clock_timestamp()) AS expired FROM charges WHERE txid = ${txid}::uuid`;
      if (deadline.expired) {
        const expired = await tx.charge.update({ where: { txid }, data: { status: "EXPIRED" } });
        return { charge: expired, expired: true };
      }
      const debited = await tx.account.updateMany({ where: { id: payerAccountId, balanceCents: { gte: charge.amountCents } }, data: { balanceCents: { decrement: charge.amountCents } } });
      if (debited.count !== 1) throw new ServiceError(409, "Insufficient fictitious balance");
      await tx.account.update({ where: { id: charge.recipientAccountId }, data: { balanceCents: { increment: charge.amountCents } } });
      await tx.ledgerEntry.createMany({ data: [
        { txid, accountId: payerAccountId, amountCents: -charge.amountCents },
        { txid, accountId: charge.recipientAccountId, amountCents: charge.amountCents },
      ] });
      const paid = await tx.charge.update({ where: { txid }, data: { status: "PAID", paidAt: new Date() } });
      const eventId = randomUUID();
      const body = JSON.stringify({ eventId, type: "charge.paid", txid, externalId: charge.externalId, payerAccountId, recipientAccountId: charge.recipientAccountId, amountCents: charge.amountCents, status: "PAID" });
      await tx.webhookEvent.create({ data: { eventId, txid, body } });
      return { charge: paid, expired: false };
    });
    // Throw only after the transaction commits, preserving EXPIRED.
    if (result.expired) throw new ServiceError(409, "Charge expired", "CHARGE_EXPIRED");
    return result.charge;
  }
}
