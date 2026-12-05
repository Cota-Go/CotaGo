import { InvalidSessionError, WalletNotReadyError } from '../../identity/application/verified-identity-provider';

type Reader = { execute(token: string, resource: 'wallet'): Promise<{ wallet: { address: string } | null } | null> };
type Investment = { id: string; name: string; contractAddress: string | null };

export function createPositionsHandler(getReader: () => Reader, list: () => Promise<Investment[]>, balance: (address: string, contract: string) => Promise<string>, legacyContract: () => string) {
  return async (request: Request) => {
    const headers = { 'Cache-Control': 'no-store' };
    const token = /^Bearer ([^\s]+)$/i.exec(request.headers.get('authorization') ?? '');
    if (!token) return Response.json({ error: 'Autenticação necessária.' }, { status: 401, headers });
    try {
      const identity = await getReader().execute(token[1], 'wallet');
      if (!identity?.wallet) return Response.json({ error: 'Carteira não encontrada.' }, { status: 404, headers });
      const investments = await list();
      if (investments.some(i => i.id === 'cotago-legacy') && !legacyContract()) throw new Error('Contrato legado indisponível');
      const configured = investments.map(i => ({ ...i, contract: i.id === 'cotago-legacy' ? legacyContract() : i.contractAddress })).filter(i => i.contract);
      const addresses = configured.map(i => i.contract!.toLowerCase());
      if (new Set(addresses).size !== addresses.length) throw new Error('Contratos duplicados');
      const items = await Promise.all(configured.map(async i => ({ investmentId: i.id, name: i.name, quantity: await balance(identity.wallet!.address, i.contract!) })));
      return Response.json({ items, network: 'base-sepolia', simulated: true }, { headers });
    } catch (error) {
      if (error instanceof InvalidSessionError) return Response.json({ error: 'Sessão inválida ou expirada.' }, { status: 401, headers });
      if (error instanceof WalletNotReadyError) return Response.json({ error: 'Carteira ainda não está pronta.' }, { status: 409, headers });
      return Response.json({ error: 'Não foi possível consultar suas cotas.' }, { status: 503, headers });
    }
  };
}
