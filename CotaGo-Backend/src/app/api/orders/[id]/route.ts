import { getCurrentIdentityReader } from "@/modules/identity/infrastructure/current-identity-composition";
import { createOrdersHandler } from "@/modules/investments/http/orders-controller";
import { getOrders } from "@/modules/investments/infrastructure/composition";
export const runtime = "nodejs";
const handler = createOrdersHandler(getCurrentIdentityReader, getOrders, "get");
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) { return handler(request, (await context.params).id); }
