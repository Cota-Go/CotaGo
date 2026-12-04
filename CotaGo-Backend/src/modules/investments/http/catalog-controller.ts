import { InvalidSessionError, WalletNotReadyError } from '../../identity/application/verified-identity-provider';
import { listInvestments, type CatalogRepository } from '../application/catalog';

type Reader = { execute(token: string, resource: 'user'): Promise<{ user: { id: string } } | null> };

export function createCatalogHandler(getReader: () => Reader, getRepository: () => CatalogRepository, getLegacyPrice: () => number, getLegacyContract: () => string = () => '') {
  return async (request: Request) => {
    const headers = { 'Cache-Control': 'no-store' };
    const token = /^Bearer ([^\s]+)$/i.exec(request.headers.get('authorization') ?? '');
    if (!token) return Response.json({ error: 'Autenticação necessária.' }, { status: 401, headers });
    try {
      const identity = await getReader().execute(token[1], 'user');
      if (!identity) return Response.json({ error: 'Usuário não encontrado.' }, { status: 404, headers });
      const items = await listInvestments(getRepository(), getLegacyPrice(), getLegacyContract());
      return Response.json({ items }, { headers });
    } catch (error) {
      if (error instanceof InvalidSessionError) return Response.json({ error: 'Sessão inválida ou expirada.' }, { status: 401, headers });
      if (error instanceof WalletNotReadyError) return Response.json({ error: 'Conta ainda não está pronta.' }, { status: 409, headers });
      return Response.json({ error: 'Não foi possível consultar os investimentos.' }, { status: 503, headers });
    }
  };
}
