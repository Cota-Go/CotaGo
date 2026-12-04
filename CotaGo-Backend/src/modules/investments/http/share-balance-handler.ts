import { InvalidSessionError, WalletNotReadyError } from "../../identity/application/verified-identity-provider";

type Reader = { execute(token: string, resource: "wallet"): Promise<{ wallet: { address: string } | null } | null> };

export function createShareBalanceHandler(getReader: () => Reader, balanceOf: (address: string) => Promise<string>) {
  return async (request: Request) => {
    const headers = { "Cache-Control": "no-store" };
    const token = /^Bearer ([^\s]+)$/i.exec(request.headers.get("authorization") ?? "");
    if (!token) return Response.json({ error: "Autenticação necessária." }, { status: 401, headers });
    try {
      const identity = await getReader().execute(token[1], "wallet");
      if (!identity?.wallet) return Response.json({ error: "Carteira não encontrada." }, { status: 404, headers });
      const quantity = await balanceOf(identity.wallet.address);
      return Response.json({ quantity, network: "base-sepolia", simulated: true }, { headers });
    } catch (error) {
      if (error instanceof InvalidSessionError) return Response.json({ error: "Sessão inválida ou expirada." }, { status: 401, headers });
      if (error instanceof WalletNotReadyError) return Response.json({ error: "Sua carteira ainda está sendo preparada." }, { status: 409, headers });
      return Response.json({ error: "Não foi possível consultar suas cotas." }, { status: 503, headers });
    }
  };
}
