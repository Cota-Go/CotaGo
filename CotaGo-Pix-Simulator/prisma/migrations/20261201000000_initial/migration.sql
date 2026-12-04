CREATE TYPE "AccountKind" AS ENUM ('INVESTOR', 'CUSTODY');
CREATE TYPE "ChargeStatus" AS ENUM ('PENDING', 'PAID');
CREATE TABLE "accounts" (
  "id" TEXT PRIMARY KEY, "kind" "AccountKind" NOT NULL,
  "balance_cents" INTEGER NOT NULL CHECK ("balance_cents" >= 0),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "charges" (
  "txid" UUID PRIMARY KEY, "external_id" TEXT NOT NULL UNIQUE,
  "payer_account_id" TEXT NOT NULL REFERENCES "accounts"("id") ON DELETE RESTRICT,
  "recipient_account_id" TEXT NOT NULL REFERENCES "accounts"("id") ON DELETE RESTRICT,
  "amount_cents" INTEGER NOT NULL CHECK ("amount_cents" > 0),
  "status" "ChargeStatus" NOT NULL DEFAULT 'PENDING',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "paid_at" TIMESTAMP(3),
  CHECK ("payer_account_id" <> "recipient_account_id")
);
CREATE TABLE "ledger_entries" (
  "id" UUID PRIMARY KEY, "txid" UUID NOT NULL REFERENCES "charges"("txid") ON DELETE RESTRICT,
  "account_id" TEXT NOT NULL REFERENCES "accounts"("id") ON DELETE RESTRICT,
  "amount_cents" INTEGER NOT NULL CHECK ("amount_cents" <> 0),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE ("txid", "account_id")
);
CREATE TABLE "webhook_events" (
  "event_id" UUID PRIMARY KEY, "txid" UUID NOT NULL UNIQUE REFERENCES "charges"("txid") ON DELETE RESTRICT,
  "body" TEXT NOT NULL, "attempts" INTEGER NOT NULL DEFAULT 0,
  "next_attempt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "delivered_at" TIMESTAMP(3)
);
CREATE INDEX "webhook_events_delivered_at_next_attempt_idx" ON "webhook_events" ("delivered_at", "next_attempt");
