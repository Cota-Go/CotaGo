-- Existing charges expire 15 minutes after their original creation time.
ALTER TYPE "ChargeStatus" ADD VALUE 'EXPIRED';
ALTER TABLE "charges" ADD COLUMN "expires_at" TIMESTAMP(3);
UPDATE "charges" SET "expires_at" = "created_at" + INTERVAL '15 minutes';
ALTER TABLE "charges" ALTER COLUMN "expires_at" SET DEFAULT (timezone('UTC', CURRENT_TIMESTAMP) + INTERVAL '15 minutes');
ALTER TABLE "charges" ALTER COLUMN "expires_at" SET NOT NULL;
