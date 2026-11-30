import { WalletAlreadyLinkedError } from "../../domain/identity";
import { InvalidSessionError, WalletNotReadyError } from "../../application/verified-identity-provider";
import { parseBearerToken, type SessionResponseDto } from "../dto/session.dto";

type Sync = { execute(token: string): Promise<SessionResponseDto> };

export function createSessionHandler(getSync: () => Sync) {
  return async (request: Request): Promise<Response> => {
    const token = parseBearerToken(request.headers.get("authorization"));
    const headers = { "Cache-Control": "no-store" };
    if (!token) return Response.json({ error: "Autenticação necessária." }, { status: 401, headers });
    try {
      const { user, wallet } = await getSync().execute(token);
      const response: SessionResponseDto = { user: { id: user.id }, wallet: { address: wallet.address } };
      return Response.json(response, { headers });
    } catch (error) {
      if (error instanceof InvalidSessionError) return Response.json({ error: "Sessão inválida ou expirada." }, { status: 401, headers });
      if (error instanceof WalletNotReadyError) return Response.json({ error: "Sua carteira ainda está sendo preparada. Tente novamente." }, { status: 409, headers });
      if (error instanceof WalletAlreadyLinkedError) return Response.json({ error: "Não foi possível associar a carteira." }, { status: 409, headers });
      return Response.json({ error: "Não foi possível concluir a operação. Tente novamente." }, { status: 503, headers });
    }
  };
}
