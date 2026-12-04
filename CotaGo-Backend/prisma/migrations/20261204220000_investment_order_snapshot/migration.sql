-- Esta migration complementa a migration do catálogo já aplicada em DEV.
-- Ordens não legadas ainda não tinham suporte de emissão por contrato.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM investment_orders WHERE investment_id <> 'cotago-legacy') THEN
    RAISE EXCEPTION 'Existem ordens de investimentos não legados; é preciso reconciliá-las antes da migration';
  END IF;
END;
$$;

ALTER TABLE "investment_orders" ADD COLUMN "investment_name" TEXT NOT NULL DEFAULT 'Fundo CotaGo';
ALTER TABLE "investment_orders" ADD COLUMN "investment_contract_address" TEXT;

CREATE UNIQUE INDEX "investments_contract_address_ci_key"
  ON "investments" (lower("contract_address")) WHERE "contract_address" IS NOT NULL;

-- Atualiza somente o valor de exemplo original ainda não ativado.
UPDATE investments SET unit_price_cents = 2000
  WHERE id = 'estabilidade' AND unit_price_cents = 1000 AND active = false;

CREATE FUNCTION protect_investment_contract() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.contract_address IS DISTINCT FROM OLD.contract_address
     AND EXISTS (SELECT 1 FROM investment_orders WHERE investment_id = OLD.id) THEN
    RAISE EXCEPTION 'Contrato não pode ser alterado após a primeira ordem';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER investments_immutable_contract BEFORE UPDATE OF contract_address ON investments
  FOR EACH ROW EXECUTE FUNCTION protect_investment_contract();

CREATE FUNCTION protect_order_investment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.investment_id IS DISTINCT FROM OLD.investment_id
     OR NEW.investment_name IS DISTINCT FROM OLD.investment_name
     OR NEW.investment_contract_address IS DISTINCT FROM OLD.investment_contract_address
     OR NEW.quantity IS DISTINCT FROM OLD.quantity
     OR NEW.unit_price_cents IS DISTINCT FROM OLD.unit_price_cents
     OR NEW.amount_cents IS DISTINCT FROM OLD.amount_cents THEN
    RAISE EXCEPTION 'Investimento e valores de uma ordem não podem ser alterados';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER investment_orders_immutable_values BEFORE UPDATE ON investment_orders
  FOR EACH ROW EXECUTE FUNCTION protect_order_investment();
