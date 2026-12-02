CREATE TABLE "investment_orders" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "idempotency_key" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price_cents" INTEGER NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "payer_account_id" TEXT NOT NULL,
    "recipient_account_id" TEXT NOT NULL,
    "txid" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING_PAYMENT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "investment_orders_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "investment_orders_quantity_check" CHECK ("quantity" > 0),
    CONSTRAINT "investment_orders_price_check" CHECK ("unit_price_cents" > 0 AND "amount_cents" = "quantity" * "unit_price_cents"),
    CONSTRAINT "investment_orders_status_check" CHECK ("status" IN ('PENDING_PAYMENT', 'PAYMENT_CONFIRMED'))
);
CREATE UNIQUE INDEX "investment_orders_user_id_idempotency_key_key" ON "investment_orders"("user_id", "idempotency_key");
CREATE UNIQUE INDEX "investment_orders_txid_key" ON "investment_orders"("txid");
ALTER TABLE "investment_orders" ADD CONSTRAINT "investment_orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
