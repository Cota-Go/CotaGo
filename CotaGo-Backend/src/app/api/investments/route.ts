import { getPrismaClient } from '@/infrastructure/database/prisma';
import { getCurrentIdentityReader } from '@/modules/identity/infrastructure/current-identity-composition';
import { createCatalogHandler } from '@/modules/investments/http/catalog-controller';
import { PrismaCatalog } from '@/modules/investments/infrastructure/prisma-catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const GET = createCatalogHandler(getCurrentIdentityReader, () => new PrismaCatalog(getPrismaClient()), () => {
  const raw = process.env.PIX_UNIT_PRICE_CENTS ?? '1000';
  if (!/^[1-9][0-9]*$/.test(raw)) throw new Error('Preço inválido');
  return Number(raw);
}, () => process.env.SHARES_CONTRACT_ADDRESS ?? '');
