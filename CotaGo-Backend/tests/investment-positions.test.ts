import { expect, jest, test } from '@jest/globals';
import { createPositionsHandler } from '../src/modules/investments/http/positions-controller';

test('consulta cada contrato para a carteira verificada, inclusive ativos inativos', async () => {
  const balance = jest.fn(async (_wallet: string, contract: string) => contract === '0xlegacy' ? '2' : '3');
  const handler = createPositionsHandler(() => ({ execute: async () => ({ wallet: { address: 'wallet-verificada' } }) }), async () => [
    { id: 'cotago-legacy', name: 'Fundo', contractAddress: null },
    { id: 'outro', name: 'Outro', contractAddress: '0xoutro' },
    { id: 'futuro', name: 'Futuro', contractAddress: null },
  ], balance, () => '0xlegacy');
  const response = await handler(new Request('http://localhost/api/wallets/me/positions?address=outra', { headers: { Authorization: 'Bearer token' } }));
  expect(response.status).toBe(200);
  expect((await response.json()).items).toEqual([{ investmentId: 'cotago-legacy', name: 'Fundo', quantity: '2' }, { investmentId: 'outro', name: 'Outro', quantity: '3' }]);
  expect(balance).toHaveBeenCalledWith('wallet-verificada', '0xoutro');
});

test('recusa contratos duplicados sem mostrar saldo enganoso', async () => {
  const handler = createPositionsHandler(() => ({ execute: async () => ({ wallet: { address: 'wallet' } }) }), async () => [{ id: 'cotago-legacy', name: 'A', contractAddress: null }, { id: 'b', name: 'B', contractAddress: '0xABC' }], async () => '0', () => '0xabc');
  expect((await handler(new Request('http://localhost', { headers: { Authorization: 'Bearer token' } }))).status).toBe(503);
});
