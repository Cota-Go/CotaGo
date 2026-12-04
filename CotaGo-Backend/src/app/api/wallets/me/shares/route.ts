import { getCurrentIdentityReader } from "@/modules/identity/infrastructure/current-identity-composition";
import { createShareBalanceHandler } from "@/modules/investments/http/share-balance-handler";
import { getShareBalance } from "@/modules/investments/infrastructure/share-balance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = createShareBalanceHandler(getCurrentIdentityReader, getShareBalance);
