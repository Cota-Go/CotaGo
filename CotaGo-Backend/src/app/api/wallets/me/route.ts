import { createCurrentIdentityHandler } from "@/modules/identity/http/current-identity-handler";
import { getCurrentIdentityReader } from "@/modules/identity/infrastructure/current-identity-composition";

export const runtime = "nodejs";
export const GET = createCurrentIdentityHandler(getCurrentIdentityReader, "wallet");
