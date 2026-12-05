import { getPrismaClient } from '@/infrastructure/database/prisma';
import { getCurrentIdentityReader } from '@/modules/identity/infrastructure/current-identity-composition';
import { createPositionsHandler } from '@/modules/investments/http/positions-controller';
import { getShareBalance } from '@/modules/investments/infrastructure/share-balance';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const GET = createPositionsHandler(getCurrentIdentityReader, () => getPrismaClient().investment.findMany({ select: { id: true, name: true, contractAddress: true }, orderBy: { id: 'asc' } }), getShareBalance, () => process.env.SHARES_CONTRACT_ADDRESS ?? '');
