import { normalizeEthereumAddress } from "../domain/identity";
import type { IdentityRepository } from "./identity-repository";

// Only call with a Privy identity and wallet association verified by the server.
export class IdentityService {
  constructor(private readonly repository: IdentityRepository) {}

  async syncVerifiedIdentity(privyUserId: string, verifiedWalletAddress: string) {
    const id = privyUserId.trim();
    if (!id) throw new Error("Identificador Privy inválido.");
    const address = normalizeEthereumAddress(verifiedWalletAddress);
    const user = await this.repository.findOrCreateUser(id);
    const wallet = await this.repository.linkWallet(user.id, address);
    return { user, wallet };
  }
}
