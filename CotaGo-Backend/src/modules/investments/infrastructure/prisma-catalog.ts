import type { PrismaClient } from '../../../../generated/prisma/client';
import type { CatalogRepository } from '../application/catalog';

export class PrismaCatalog implements CatalogRepository {
  constructor(private readonly prisma: PrismaClient) {}

  list() {
    return this.prisma.investment.findMany({
      select: { id: true, name: true, description: true, unitPriceCents: true, riskLevel: true, illustrativeHistory: true, active: true, contractAddress: true },
      orderBy: [{ unitPriceCents: 'asc' }, { id: 'asc' }],
    });
  }
}
