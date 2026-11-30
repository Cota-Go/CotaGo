-- Fail without changing existing records if a user already has multiple wallets.
CREATE UNIQUE INDEX "wallets_user_id_chain_type_key" ON "wallets"("user_id", "chain_type");
DROP INDEX "wallets_user_id_idx";
