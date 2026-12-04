import { isAddress } from 'viem';

export type CatalogInvestment = {
  id: string;
  name: string;
  description: string;
  unitPriceCents: number;
  riskLevel: string;
  illustrativeHistory: unknown;
  active: boolean;
  contractAddress?: string | null;
};

export interface CatalogRepository {
  list(): Promise<CatalogInvestment[]>;
}

export async function listInvestments(repository: CatalogRepository, legacyPriceCents: number, legacyContract = '') {
  if (!Number.isSafeInteger(legacyPriceCents) || legacyPriceCents < 1 || legacyPriceCents > 200000) throw new Error('Preço inválido');
  const investments = await repository.list();
  return investments.map((investment) => ({
    id: investment.id,
    name: investment.name,
    description: investment.description,
    unitPriceCents: investment.id === 'cotago-legacy' ? legacyPriceCents : investment.unitPriceCents,
    riskLevel: investment.riskLevel,
    history: { illustrative: true as const, values: investment.illustrativeHistory },
    availableForPurchase: investment.active && (investment.id === 'cotago-legacy' || (!!investment.contractAddress && isAddress(investment.contractAddress) && isAddress(legacyContract) && investment.contractAddress.toLowerCase() !== legacyContract.toLowerCase())),
    simulated: true as const,
  }));
}
