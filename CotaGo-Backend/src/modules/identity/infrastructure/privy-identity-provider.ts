import { InvalidAuthTokenError, PrivyClient } from "@privy-io/node";
import { InvalidSessionError, WalletNotReadyError, type VerifiedIdentityProvider } from "../application/verified-identity-provider";

export class PrivyIdentityProvider implements VerifiedIdentityProvider {
  constructor(private readonly privy: PrivyClient) {}

  async verify(token: string) {
    let userId: string;
    try {
      const claims = await this.privy.utils().auth().verifyAccessToken(token);
      userId = claims.user_id;
    } catch (error) {
      if (error instanceof InvalidAuthTokenError) throw new InvalidSessionError();
      throw error;
    }
    const user = await this.privy.users()._get(userId);
    if (user.id !== userId || user.is_guest || user.frozen_at) throw new InvalidSessionError();
    const wallet = user.linked_accounts.find((account) =>
      account.type === "wallet" && account.chain_type === "ethereum" &&
      account.wallet_client_type === "privy" && account.connector_type === "embedded" &&
      "wallet_index" in account && account.wallet_index === 0 &&
      "user_can_sign" in account && account.user_can_sign === true,
    );
    if (!wallet || !("address" in wallet)) throw new WalletNotReadyError();
    return { privyUserId: userId, walletAddress: wallet.address };
  }
}
