import { InvalidAuthTokenError, PrivyClient } from "@privy-io/node";
import type { AuthenticationProvider } from "../application/authentication-provider";
import { InvalidSessionError } from "../application/verified-identity-provider";

export class PrivyAuthenticationProvider implements AuthenticationProvider {
  constructor(private readonly privy: PrivyClient) {}

  async verifyUser(token: string) {
    let userId: string;
    try {
      userId = (await this.privy.utils().auth().verifyAccessToken(token)).user_id;
    } catch (error) {
      if (error instanceof InvalidAuthTokenError) throw new InvalidSessionError();
      throw error;
    }
    // Avoid the SDK default of three 60-second attempts delaying the login flow.
    const user = await this.privy.users()._get(userId, { timeout: 20_000, maxRetries: 0 });
    if (user.id !== userId || user.is_guest || user.frozen_at) throw new InvalidSessionError();
    return { privyUserId: userId };
  }
}
