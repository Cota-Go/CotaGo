-- Preserva a associação das ordens existentes ao fundo original.
CREATE TABLE "investments" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "unit_price_cents" INTEGER NOT NULL,
  "risk_level" TEXT NOT NULL,
  "illustrative_history" JSONB NOT NULL,
  "contract_address" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "investments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "investments_price_positive" CHECK ("unit_price_cents" > 0),
  CONSTRAINT "investments_risk_level" CHECK ("risk_level" IN ('LOW', 'MODERATE', 'HIGH'))
);

CREATE UNIQUE INDEX "investments_contract_address_key" ON "investments"("contract_address");

-- O contrato legado é fornecido pela configuração existente de cada ambiente.
INSERT INTO "investments" ("id", "name", "description", "unit_price_cents", "risk_level", "illustrative_history", "active") VALUES
  ('cotago-legacy', 'Fundo CotaGo', 'Fundo disponível na demonstração.', 1000, 'MODERATE', '[100,102,99,103,101,105,104,107]', true),
  ('estabilidade', 'Estabilidade', 'Exemplo com pequenas oscilações.', 1000, 'LOW', '[100,101,100,102,101,103,102,104]', false),
  ('equilibrio', 'Equilíbrio', 'Exemplo com oscilações intermediárias.', 2500, 'MODERATE', '[100,105,102,108,104,110,107,112]', false),
  ('crescimento', 'Crescimento', 'Exemplo com oscilações mais acentuadas.', 5000, 'HIGH', '[100,112,98,115,103,120,107,124]', false);

ALTER TABLE "investment_orders" ADD COLUMN "investment_id" TEXT NOT NULL DEFAULT 'cotago-legacy';
ALTER TABLE "investment_orders" ADD CONSTRAINT "investment_orders_investment_id_fkey"
  FOREIGN KEY ("investment_id") REFERENCES "investments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
