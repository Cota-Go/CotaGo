CREATE TABLE "wallet_provisioning" (
  "privy_user_id" TEXT NOT NULL,
  "key" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lock_until" TIMESTAMP(3),
  "lock_owner" UUID,
  CONSTRAINT "wallet_provisioning_pkey" PRIMARY KEY ("privy_user_id")
);
CREATE UNIQUE INDEX "wallet_provisioning_key_key" ON "wallet_provisioning"("key");
