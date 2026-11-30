import { InvalidSessionError, WalletNotReadyError } from "../application/verified-identity-provider";

type Reader = { execute(token: string, resource: "user" | "wallet"): Promise<{ user: { id: string }; wallet: { address: string } | null } | null> };

export function createCurrentIdentityHandler(getReader: () => Reader, resource: "user" | "wallet") {
  return async (request: Request) => {
    const headers = { "Cache-Control": "no-store" };
    const token = /^Bearer ([^\s]+)$/i.exec(request.headers.get("authorization") ?? "");
    if (!token) return Response.json({ error: "Autenticação necessária." }, { status: 401, headers });
    try {
      const identity = await getReader().execute(token[1], resource);
      if (!identity || (resource === "wallet" && !identity.wallet)) return Response.json({ error: "Recurso não encontrado." }, { status: 404, headers });
      return Response.json(resource === "user" ? { user: { id: identity.user.id } } : { wallet: { address: identity.wallet!.address } }, { headers });
    } catch (error) {
      if (error instanceof InvalidSessionError) return Response.json({ error: "Sessão inválida ou expirada." }, { status: 401, headers });
      if (error instanceof WalletNotReadyError) return Response.json({ error: "Sua carteira ainda está sendo preparada." }, { status: 409, headers });
      return Response.json({ error: "Não foi possível concluir a operação." }, { status: 503, headers });
    }
  };
}
