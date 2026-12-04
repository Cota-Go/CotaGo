BEGIN;
ALTER TABLE "share_issuances"
  ADD COLUMN "chain_id" INTEGER,
  ADD COLUMN "contract_address" TEXT,
  ADD COLUMN "issuer_address" TEXT,
  ADD COLUMN "transaction_hash" TEXT,
  ADD COLUMN "signed_transaction" TEXT,
  ADD COLUMN "confirmed_block" BIGINT;
ALTER TABLE "share_issuances" ADD CONSTRAINT "share_issuances_status_check"
  CHECK ("status" IN ('PENDING', 'PREPARING', 'SIGNED', 'CONFIRMED', 'FAILED'));
CREATE UNIQUE INDEX "share_issuances_transaction_hash_key" ON "share_issuances"("transaction_hash");
-- Uma única transação ativa por banco evita que processos concorrentes reutilizem nonce.
CREATE UNIQUE INDEX "share_issuances_one_active_transaction"
  ON "share_issuances" ((1)) WHERE "status" IN ('PREPARING', 'SIGNED');
COMMIT;
