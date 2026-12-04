import { getCurrentIdentityReader } from "@/modules/identity/infrastructure/current-identity-composition";
import { createOrdersHandler, createOrderHistoryHandler } from "@/modules/investments/http/orders-controller";
import { getOrderHistory, getOrders } from "@/modules/investments/infrastructure/composition";
export const runtime = "nodejs";
const handler = createOrdersHandler(getCurrentIdentityReader, getOrders, "create");
export async function POST(request: Request) { return handler(request); }
export const GET = createOrderHistoryHandler(getCurrentIdentityReader, getOrderHistory);
