import { createPixWebhookHandler } from "@/modules/investments/http/pix-webhook-controller";
import { getOrderRepository } from "@/modules/investments/infrastructure/composition";
export const runtime = "nodejs";
export const POST = createPixWebhookHandler(getOrderRepository, () => process.env.PIX_WEBHOOK_SECRET);
