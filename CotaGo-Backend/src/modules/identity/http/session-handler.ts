import { WalletAlreadyLinkedError } from "../domain/identity";
import { InvalidSessionError, WalletNotReadyError } from "../application/verified-identity-provider";

type Sync = { execute(token: string): Promise<{ user: { id: string }; wallet: { address: string } }> };

export function createSessionHandler(getSync: () => Sync) {
  return async (request: Request): Promise<Response> => {
    const match = /^Bearer ([^\s]+)$/i.exec(request.headers.get("authorization") ?? "");
    const headers = { "Cache-Control": "no-store" };
    if (!match) return Response.json({ error: "Autenticação necessária." }, { status: 401, headers });
    try {
      const { user, wallet } = await getSync().execute(match[1]);
      return Response.json({ user: { id: user.id }, wallet: { address: wallet.address } }, { headers });
    } catch (error) {
      if (error instanceof InvalidSessionError) return Response.json({ error: "Sessão inválida ou expirada." }, { status: 401, headers });
      if (error instanceof WalletNotReadyError) return Response.json({ error: "Sua carteira ainda está sendo preparada. Tente novamente." }, { status: 409, headers });
      if (error instanceof WalletAlreadyLinkedError) return Response.json({ error: "Não foi possível associar a carteira." }, { status: 409, headers });
      return Response.json({ error: "Não foi possível concluir a operação. Tente novamente." }, { status: 503, headers });
    }
  };
}
