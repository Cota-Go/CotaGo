import { InvalidSessionError, WalletNotReadyError } from "../../identity/application/verified-identity-provider";
import { OrderConflict, OrderNotFound, PixChargeExpired, PixOperationConflict, type Order, type Orders } from "../application/orders";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Reader = { execute(token: string, resource: "user"): Promise<{ user: { id: string } } | null> };
type Service = Pick<Orders, "create" | "get" | "pay">;
function publicOrder(order: Order) {
  const issuance = order.issuance ? { status: order.issuance.status, chainId: order.issuance.chainId, transactionHash: order.issuance.transactionHash } : null;
  const receipt = order.status === "PAYMENT_CONFIRMED" && order.txid && issuance?.status === "CONFIRMED" && issuance.transactionHash && issuance.chainId
    ? { paymentId: order.txid, investmentId: order.investmentId ?? 'cotago-legacy', investmentName: order.investmentName ?? 'Fundo CotaGo', amountCents: order.amountCents, quantity: order.quantity, status: "CONFIRMED", chainId: issuance.chainId, transactionHash: issuance.transactionHash, simulated: true }
    : null;
  return { id: order.id, investmentId: order.investmentId ?? 'cotago-legacy', investmentName: order.investmentName ?? 'Fundo CotaGo', quantity: order.quantity, unitPriceCents: order.unitPriceCents, amountCents: order.amountCents, status: order.status, paymentStatus: paymentStatus(order), txid: order.txid, expiresAt: order.chargeExpiresAt, issuance, receipt, simulated: true };
}
function paymentStatus(order: Order) {
  if (order.status === "PAYMENT_CONFIRMED") return "CONFIRMED";
  if (order.paymentRequestedAt) return "PROCESSING";
  return "AWAITING_PAYMENT";
}

export function createOrderHistoryHandler(getReader: () => Reader, getOrders: () => Pick<Orders, "list">) {
  return async (request: Request) => {
    const headers = { "Cache-Control": "no-store" };
    const token = /^Bearer ([^\s]+)$/i.exec(request.headers.get("authorization") ?? "");
    if (!token) return Response.json({ error: "Autenticação necessária." }, { status: 401, headers });
    const params = new URL(request.url).searchParams;
    const rawLimit = params.get("limit") ?? "20";
    const before = params.get("cursor") ?? undefined;
    if (!/^(?:[1-9]|[1-4][0-9]|50)$/.test(rawLimit) || (before !== undefined && !uuid.test(before))) {
      return Response.json({ error: "Parâmetros de consulta inválidos." }, { status: 400, headers });
    }
    try {
      const identity = await getReader().execute(token[1], "user");
      if (!identity) return Response.json({ error: "Usuário não encontrado." }, { status: 404, headers });
      const { items, nextCursor } = await getOrders().list(identity.user.id, Number(rawLimit), before);
      return Response.json({ items: items.map(order => ({ id: order.id, investmentId: order.investmentId ?? 'cotago-legacy', investmentName: order.investmentName ?? 'Fundo CotaGo', createdAt: order.createdAt, quantity: order.quantity, amountCents: order.amountCents, paymentStatus: paymentStatus(order), issuanceStatus: order.issuance?.status ?? null })), nextCursor }, { headers });
    } catch (error) {
      if (error instanceof InvalidSessionError) return Response.json({ error: "Sessão inválida ou expirada." }, { status: 401, headers });
      if (error instanceof WalletNotReadyError) return Response.json({ error: "Carteira ainda não está pronta." }, { status: 409, headers });
      if (error instanceof OrderNotFound) return Response.json({ error: "Histórico não encontrado." }, { status: 404, headers });
      return Response.json({ error: "Não foi possível consultar o histórico." }, { status: 503, headers });
    }
  };
}
export function createOrdersHandler(getReader: () => Reader, getOrders: () => Service, action: "create" | "get" | "pay") {
  return async (request: Request, id?: string) => {
    const headers = { "Cache-Control": "no-store" };
    const token = /^Bearer ([^\s]+)$/i.exec(request.headers.get("authorization") ?? "");
    if (!token) return Response.json({ error: "Autenticação necessária." }, { status: 401, headers });
    if (action !== "create" && (!id || !uuid.test(id))) return Response.json({ error: "Ordem inválida." }, { status: 400, headers });
    let key = ""; let quantity = 0; let investmentId = 'cotago-legacy';
    if (action === "create") {
      key = request.headers.get("idempotency-key") ?? "";
      if (!uuid.test(key)) return Response.json({ error: "Informe Idempotency-Key como UUID." }, { status: 400, headers });
      const data: unknown = await request.json().catch(() => null);
      if (!data || typeof data !== "object" || !("quantity" in data) || typeof data.quantity !== "number" || !Number.isInteger(data.quantity) || data.quantity < 1 || data.quantity > 10000) return Response.json({ error: "Informe uma quantidade inteira entre 1 e 10000." }, { status: 400, headers });
      quantity = data.quantity;
      if ('investmentId' in data) {
        if (typeof data.investmentId !== 'string' || !/^[a-z0-9-]{1,64}$/.test(data.investmentId)) return Response.json({ error: 'Investimento inválido.' }, { status: 400, headers });
        investmentId = data.investmentId;
      }
    }
    try {
      const identity = await getReader().execute(token[1], "user");
      if (!identity) return Response.json({ error: "Usuário não encontrado." }, { status: 404, headers });
      const service = getOrders();
      const order = action === "create" ? await service.create(identity.user.id, key, quantity, investmentId) : action === "pay" ? await service.pay(identity.user.id, id!) : await service.get(identity.user.id, id!);
      return Response.json({ order: publicOrder(order) }, { status: action === "create" ? 201 : 200, headers });
    } catch (error) {
      if (error instanceof InvalidSessionError) return Response.json({ error: "Sessão inválida ou expirada." }, { status: 401, headers });
      if (error instanceof WalletNotReadyError || error instanceof OrderConflict) return Response.json({ error: "Não foi possível concluir a operação neste estado." }, { status: 409, headers });
      if (error instanceof PixChargeExpired) return Response.json({ code: "CHARGE_EXPIRED", error: "A cobrança fictícia venceu e não pode ser paga." }, { status: 409, headers });
      if (error instanceof PixOperationConflict) return Response.json({ error: "Pagamento fictício recusado ou operação em conflito. Confira o saldo e tente novamente." }, { status: 409, headers });
      if (error instanceof OrderNotFound) return Response.json({ error: "Ordem não encontrada." }, { status: 404, headers });
      return Response.json({ error: "Não foi possível concluir a operação. Tente novamente." }, { status: 503, headers });
    }
  };
}
