import { randomUUID } from "node:crypto";
import type { PrivyClient } from "@privy-io/node";
import type { PrismaClient } from "../../../../generated/prisma/client";
import { WalletNotReadyError } from "../application/verified-identity-provider";
import type { WalletProvisioner } from "../application/wallet-provisioner";

export class PrivyWalletProvisioner implements WalletProvisioner {
  constructor(private readonly privy: PrivyClient, private readonly prisma: PrismaClient) {}

  async ensureWallet(privyUserId: string): Promise<string> {
    const owner = randomUUID();
    // Record the key before any request that can create a wallet.
    const operation = await this.prisma.walletProvisioning.upsert({
      where: { privyUserId }, create: { privyUserId }, update: {},
    });
    const now = new Date();
    const claimed = await this.prisma.walletProvisioning.updateMany({
      where: { privyUserId, OR: [{ lockUntil: null }, { lockUntil: { lt: now } }] },
      data: { lockOwner: owner, lockUntil: new Date(now.getTime() + 60_000) },
    });
    if (claimed.count !== 1) throw new WalletNotReadyError();
    try {
      const user = await this.privy.users()._get(privyUserId, { timeout: 20_000, maxRetries: 0 });
      if (user.id !== privyUserId || user.is_guest || user.frozen_at) throw new WalletNotReadyError();
      const primary = user.linked_accounts.find((account) => account.type === "wallet" && account.chain_type === "ethereum" && account.wallet_client_type === "privy" && account.connector_type === "embedded" && "wallet_index" in account && account.wallet_index === 0);
      if (primary) {
        if (!("user_can_sign" in primary) || primary.user_can_sign !== true || !("address" in primary)) throw new WalletNotReadyError();
        return primary.address;
      }
      // After expiry, an absent wallet is not enough to prove a previous timed-out
      // request cannot still complete. Fail closed for manual reconciliation.
      if (Date.now() - operation.createdAt.getTime() >= 23 * 60 * 60 * 1000) throw new WalletNotReadyError();
      const updated = await this.privy.users().pregenerateWallets(privyUserId,
        { wallets: [{ chain_type: "ethereum", external_id: operation.key }] },
        { headers: { "privy-idempotency-key": operation.key }, timeout: 20_000, maxRetries: 0 },
      );
      if (updated.id !== privyUserId || updated.is_guest || updated.frozen_at) throw new WalletNotReadyError();
      const wallet = updated.linked_accounts.find((account) => account.type === "wallet" && account.chain_type === "ethereum" && account.wallet_client_type === "privy" && account.connector_type === "embedded" && "wallet_index" in account && account.wallet_index === 0 && "user_can_sign" in account && account.user_can_sign === true);
      if (!wallet || !("address" in wallet)) throw new WalletNotReadyError();
      return wallet.address;
    } finally {
      await this.prisma.walletProvisioning.updateMany({ where: { privyUserId, lockOwner: owner }, data: { lockOwner: null, lockUntil: null } });
    }
  }
}
