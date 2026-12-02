import { getCurrentIdentityReader } from "@/modules/identity/infrastructure/current-identity-composition";
import { createOrdersHandler } from "@/modules/investments/http/orders-controller";
import { getOrders } from "@/modules/investments/infrastructure/composition";
export const runtime = "nodejs";
const handler = createOrdersHandler(getCurrentIdentityReader, getOrders, "create");
export async function POST(request: Request) { return handler(request); }
