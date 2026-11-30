export interface WalletProvisioner {
  ensureWallet(privyUserId: string): Promise<string>;
}
