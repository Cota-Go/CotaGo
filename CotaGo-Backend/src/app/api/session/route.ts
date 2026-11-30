import { PrivyClient } from "@privy-io/node";
import { getPrismaClient } from "@/infrastructure/database/prisma";
import { IdentityService } from "@/modules/identity/application/identity-service";
import { SyncSession } from "@/modules/identity/application/sync-session";
import { PrivyIdentityProvider } from "@/modules/identity/infrastructure/privy-identity-provider";
import { PrismaIdentityRepository } from "@/modules/identity/infrastructure/prisma-identity-repository";
import { createSessionHandler } from "@/modules/identity/http/session-handler";

export const runtime = "nodejs";

let service: SyncSession | undefined;
export const POST = createSessionHandler(() => {
  if (!service) {
    const appId = process.env.PRIVY_APP_ID;
    const appSecret = process.env.PRIVY_APP_SECRET;
    if (!appId || !appSecret) throw new Error("Privy não configurado.");
    const privy = new PrivyClient({ appId, appSecret });
    service = new SyncSession(new PrivyIdentityProvider(privy), new IdentityService(new PrismaIdentityRepository(getPrismaClient())));
  }
  return service;
});
