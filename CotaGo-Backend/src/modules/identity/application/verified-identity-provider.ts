export type VerifiedIdentity = { privyUserId: string; walletAddress: string };

export interface VerifiedIdentityProvider {
  verify(token: string): Promise<VerifiedIdentity>;
}

export class InvalidSessionError extends Error {}
export class WalletNotReadyError extends Error {}
