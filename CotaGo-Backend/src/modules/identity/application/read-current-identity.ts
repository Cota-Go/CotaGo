import type { IdentityRepository } from "./identity-repository";
import type { AuthenticationProvider } from "./authentication-provider";
import type { VerifiedIdentityProvider } from "./verified-identity-provider";

export class ReadCurrentIdentity {
  constructor(private readonly provider: AuthenticationProvider, private readonly repository: IdentityRepository, private readonly walletProvider: VerifiedIdentityProvider) {}

  async execute(token: string, resource: "user" | "wallet") {
    const identity = await this.provider.verifyUser(token);
    const user = await this.repository.findUserByPrivyId(identity.privyUserId);
    if (!user) return null;
    if (resource === "user") return { user, wallet: null };
    const verified = await this.walletProvider.verify(token);
    if (verified.privyUserId !== identity.privyUserId) return null;
    const wallets = await this.repository.listWallets(user.id);
    const wallet = wallets.find((item) => item.address === verified.walletAddress.toLowerCase());
    return { user, wallet: wallet ?? null };
  }
}
