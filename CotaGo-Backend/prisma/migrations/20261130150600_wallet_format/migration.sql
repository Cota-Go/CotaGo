-- Keep Ethereum addresses canonical even when a caller bypasses the application.
ALTER TABLE "wallets" ADD CONSTRAINT "wallets_ethereum_address_format"
CHECK ("chain_type" = 'ethereum' AND "address" ~ '^0x[0-9a-f]{40}$');
