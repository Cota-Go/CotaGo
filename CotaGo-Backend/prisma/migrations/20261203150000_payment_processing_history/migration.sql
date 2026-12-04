ALTER TABLE "investment_orders" ADD COLUMN "payment_requested_at" TIMESTAMP(3);
CREATE INDEX "investment_orders_user_id_created_at_id_idx" ON "investment_orders"("user_id", "created_at", "id");
