import type { VerifiedIdentityProvider } from "./verified-identity-provider";
import type { IdentityService } from "./identity-service";

export class SyncSession {
  constructor(private readonly provider: VerifiedIdentityProvider, private readonly identity: IdentityService) {}

  async execute(token: string) {
    const verified = await this.provider.verify(token);
    return this.identity.syncVerifiedIdentity(verified.privyUserId, verified.walletAddress);
  }
}
