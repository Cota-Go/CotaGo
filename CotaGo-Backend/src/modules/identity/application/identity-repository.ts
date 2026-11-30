import type { User, Wallet } from "../domain/identity";

export interface IdentityRepository {
  findOrCreateUser(privyUserId: string): Promise<User>;
  findUserByPrivyId(privyUserId: string): Promise<User | null>;
  linkWallet(userId: string, address: string): Promise<Wallet>;
  listWallets(userId: string): Promise<Wallet[]>;
}
