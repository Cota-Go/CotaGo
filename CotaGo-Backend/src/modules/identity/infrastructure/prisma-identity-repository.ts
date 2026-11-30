import { Prisma, type PrismaClient } from "../../../../generated/prisma/client";
import { WalletAlreadyLinkedError, type Wallet } from "../domain/identity";
import type { IdentityRepository } from "../application/identity-repository";

export class PrismaIdentityRepository implements IdentityRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async syncUserAndWallet(privyUserId: string, address: string) {
    // The transaction contains database operations only; no Privy HTTP calls run inside it.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          const user = await tx.user.upsert({ where: { privyUserId }, create: { privyUserId }, update: {} });
          const existing = await tx.wallet.findUnique({ where: { userId_chainType: { userId: user.id, chainType: "ethereum" } } });
          if (existing) {
            if (existing.address !== address) throw new WalletAlreadyLinkedError();
            return { user, wallet: existing as Wallet };
          }
          const wallet = await tx.wallet.create({ data: { userId: user.id, address, chainType: "ethereum" } });
          return { user, wallet: wallet as Wallet };
        });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
        const existing = await this.prisma.wallet.findUnique({ where: { chainType_address: { chainType: "ethereum", address } }, include: { user: true } });
        if (existing && existing.user.privyUserId !== privyUserId) throw new WalletAlreadyLinkedError();
        if (attempt === 2) throw error;
      }
    }
    throw new Error("Não foi possível sincronizar a identidade.");
  }

  findOrCreateUser(privyUserId: string) {
    return this.prisma.user.upsert({ where: { privyUserId }, create: { privyUserId }, update: {} });
  }

  findUserByPrivyId(privyUserId: string) {
    return this.prisma.user.findUnique({ where: { privyUserId } });
  }

  async linkWallet(userId: string, address: string): Promise<Wallet> {
    try {
      return await this.prisma.wallet.create({ data: { userId, address, chainType: "ethereum" } }) as Wallet;
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      const wallet = await this.prisma.wallet.findUnique({ where: { chainType_address: { chainType: "ethereum", address } } });
      if (!wallet) {
        const existing = await this.prisma.wallet.findUnique({ where: { userId_chainType: { userId, chainType: "ethereum" } } });
        if (existing) throw new WalletAlreadyLinkedError();
        throw error;
      }
      if (wallet.userId !== userId) throw new WalletAlreadyLinkedError();
      return wallet as Wallet;
    }
  }

  async listWallets(userId: string): Promise<Wallet[]> {
    return await this.prisma.wallet.findMany({ where: { userId, chainType: "ethereum" } }) as Wallet[];
  }
}
