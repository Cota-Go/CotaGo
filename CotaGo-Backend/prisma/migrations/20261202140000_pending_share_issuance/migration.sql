BEGIN;
CREATE TABLE "share_issuances" (
  "order_id" UUID NOT NULL,
  "payment_id" VARCHAR(66) NOT NULL,
  "wallet_address" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "share_issuances_pkey" PRIMARY KEY ("order_id"),
  CONSTRAINT "share_issuances_quantity_positive" CHECK ("quantity" > 0),
  CONSTRAINT "share_issuances_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "investment_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "share_issuances_payment_id_key" ON "share_issuances"("payment_id");

-- Ordens já pagas não recebem novamente o webhook: preservá-las na fila.
-- Interromper a migration se não for possível determinar o destino com segurança.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "investment_orders" o
    LEFT JOIN "wallets" w ON w."user_id" = o."user_id" AND w."chain_type" = 'ethereum'
    WHERE o."status" = 'PAYMENT_CONFIRMED' AND (o."txid" IS NULL OR w."id" IS NULL)
  ) THEN
    RAISE EXCEPTION 'Há pagamentos confirmados sem cobrança ou carteira; concilie antes de aplicar a migration';
  END IF;
END $$;

INSERT INTO "share_issuances" ("order_id", "payment_id", "wallet_address", "quantity", "updated_at")
SELECT o."id", '0x' || encode(sha256(convert_to('cotago:pix:' || o."id"::text || ':' || o."txid", 'UTF8')), 'hex'),
       w."address", o."quantity", CURRENT_TIMESTAMP
FROM "investment_orders" o
JOIN "wallets" w ON w."user_id" = o."user_id" AND w."chain_type" = 'ethereum'
WHERE o."status" = 'PAYMENT_CONFIRMED';
COMMIT;
