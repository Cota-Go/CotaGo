import type { AuthenticationProvider } from "../authentication-provider";
import type { IdentityService } from "../services/identity-service";
import type { WalletProvisioner } from "../wallet-provisioner";

export class SyncSession {
  constructor(private readonly provider: AuthenticationProvider, private readonly identity: IdentityService, private readonly wallet: WalletProvisioner) {}

  async execute(token: string) {
    const verified = await this.provider.verifyUser(token);
    const address = await this.wallet.ensureWallet(verified.privyUserId);
    return this.identity.syncVerifiedIdentity(verified.privyUserId, address);
  }
}
