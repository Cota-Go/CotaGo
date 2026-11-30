import { PrivyClient } from "@privy-io/node";
import { getPrismaClient } from "../../../infrastructure/database/prisma";
import { ReadCurrentIdentity } from "../application/read-current-identity";
import { PrivyAuthenticationProvider } from "./privy-authentication-provider";
import { PrivyIdentityProvider } from "./privy-identity-provider";
import { PrismaIdentityRepository } from "./prisma-identity-repository";

let reader: ReadCurrentIdentity | undefined;
export function getCurrentIdentityReader() {
  if (!reader) {
    const appId = process.env.PRIVY_APP_ID;
    const appSecret = process.env.PRIVY_APP_SECRET;
    if (!appId || !appSecret) throw new Error("Privy não configurado.");
    const privy = new PrivyClient({ appId, appSecret });
    reader = new ReadCurrentIdentity(new PrivyAuthenticationProvider(privy), new PrismaIdentityRepository(getPrismaClient()), new PrivyIdentityProvider(privy));
  }
  return reader;
}
