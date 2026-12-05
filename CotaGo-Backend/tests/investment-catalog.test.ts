import { expect, test } from '@jest/globals';
import { listInvestments, type CatalogRepository } from '../src/modules/investments/application/catalog';
import { createCatalogHandler } from '../src/modules/investments/http/catalog-controller';

const repo: CatalogRepository = { list: async () => [
  { id: 'cotago-legacy', name: 'Fundo', description: 'Exemplo', unitPriceCents: 1000, riskLevel: 'MODERATE', illustrativeHistory: [100, 105], active: true },
  { id: 'outro', name: 'Outro', description: 'Exemplo', unitPriceCents: 2500, riskLevel: 'HIGH', illustrativeHistory: [100, 110], active: true },
] };

test('catálogo utiliza preço configurado do fundo atual e não habilita emissão não implementada', async () => {
  const items = await listInvestments(repo, 1250);
  expect(items[0]).toMatchObject({ unitPriceCents: 1250, availableForPurchase: true, history: { illustrative: true } });
  expect(items[1]).toMatchObject({ unitPriceCents: 2500, availableForPurchase: false, simulated: true });
  expect(items[0]).not.toHaveProperty('contractAddress');
});

test('catálogo exige autenticação e informa falhas sem expor detalhes internos', async () => {
  const handler = createCatalogHandler(() => ({ execute: async () => ({ user: { id: 'user' } }) }), () => repo, () => 1000);
  expect((await handler(new Request('http://localhost/api/investments'))).status).toBe(401);
  const ok = await handler(new Request('http://localhost/api/investments', { headers: { Authorization: 'Bearer token' } }));
  expect(ok.status).toBe(200);
  expect((await ok.json()).items).toHaveLength(2);
  const fail = createCatalogHandler(() => ({ execute: async () => ({ user: { id: 'user' } }) }), () => ({ list: async () => { throw new Error('segredo interno'); } }), () => 1000);
  const response = await fail(new Request('http://localhost/api/investments', { headers: { Authorization: 'Bearer token' } }));
  expect(response.status).toBe(503);
  expect(JSON.stringify(await response.json())).not.toContain('segredo interno');
});
