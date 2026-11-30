import { PrivyClient } from "@privy-io/node";
import { getPrismaClient } from "@/infrastructure/database/prisma";
import { IdentityService } from "@/modules/identity/application/services/identity-service";
import { SyncSession } from "@/modules/identity/application/use-cases/sync-session";
import { PrivyAuthenticationProvider } from "@/modules/identity/infrastructure/privy-authentication-provider";
import { PrivyWalletProvisioner } from "@/modules/identity/infrastructure/privy-wallet-provisioner";
import { PrismaIdentityRepository } from "@/modules/identity/infrastructure/prisma-identity-repository";
import { createSessionHandler } from "@/modules/identity/http/controllers/session-controller";

export const runtime = "nodejs";

let service: SyncSession | undefined;
export const POST = createSessionHandler(() => {
  if (!service) {
    const appId = process.env.PRIVY_APP_ID;
    const appSecret = process.env.PRIVY_APP_SECRET;
    if (!appId || !appSecret) throw new Error("Privy não configurado.");
    const privy = new PrivyClient({ appId, appSecret });
    const prisma = getPrismaClient();
    service = new SyncSession(new PrivyAuthenticationProvider(privy), new IdentityService(new PrismaIdentityRepository(prisma)), new PrivyWalletProvisioner(privy, prisma));
  }
  return service;
});
