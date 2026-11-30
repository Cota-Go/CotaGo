export type User = { id: string; privyUserId: string; createdAt: Date; updatedAt: Date };
export type Wallet = { id: string; userId: string; address: string; chainType: "ethereum"; createdAt: Date; updatedAt: Date };

export class WalletAlreadyLinkedError extends Error {
  constructor() { super("Carteira já associada a outro usuário."); }
}

export function normalizeEthereumAddress(address: string): string {
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) throw new Error("Endereço Ethereum inválido.");
  return address.toLowerCase();
}
