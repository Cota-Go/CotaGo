import { Prisma, type PrismaClient } from "../../../../generated/prisma/client";
import { WalletAlreadyLinkedError, type Wallet } from "../domain/identity";
import type { IdentityRepository } from "../application/identity-repository";

export class PrismaIdentityRepository implements IdentityRepository {
  constructor(private readonly prisma: PrismaClient) {}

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
      if (!wallet) throw error;
      if (wallet.userId !== userId) throw new WalletAlreadyLinkedError();
      return wallet as Wallet;
    }
  }

  async listWallets(userId: string): Promise<Wallet[]> {
    return await this.prisma.wallet.findMany({ where: { userId, chainType: "ethereum" } }) as Wallet[];
  }
}
