import { PixOperationConflict, type Order, type PixGateway } from "../application/orders";

export class PixSimulator implements PixGateway {
  constructor(private readonly baseUrl: string, private readonly apiKey: string, mode = process.env.COTAGO_ENV) {
    if (!baseUrl || !apiKey) throw new Error("Simulador Pix não configurado");
    const url = new URL(baseUrl);
    if ((url.protocol !== "https:" && !(mode === "local" && url.protocol === "http:")) || url.username || url.password || url.search || url.hash) throw new Error("PIX_SIMULATOR_URL inválida ou insegura");
  }
  private async request(path: string, method: string, data: unknown): Promise<unknown> {
    const response = await fetch(`${this.baseUrl.replace(/\/$/, "")}${path}`, {
      method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify(data), signal: AbortSignal.timeout(10000), redirect: "error",
    });
    if (response.status === 409) throw new PixOperationConflict();
    if (!response.ok) throw new Error("Simulador indisponível ou operação recusada");
    return response.json();
  }
  async ensureAccount(id: string, kind: "INVESTOR" | "CUSTODY") { await this.request(`/accounts/${encodeURIComponent(id)}`, "PUT", { kind }); }
  async createCharge(order: Order) {
    const result = await this.request("/charges", "POST", { externalId: order.id, payerAccountId: order.payerAccountId, recipientAccountId: order.recipientAccountId, amountCents: order.amountCents });
    if (!result || typeof result !== "object" || !("txid" in result) || typeof result.txid !== "string" || !result.txid) throw new Error("Resposta inválida do simulador");
    return result.txid;
  }
  async pay(txid: string, payerAccountId: string) { await this.request(`/charges/${encodeURIComponent(txid)}/pay`, "POST", { payerAccountId }); }
}
