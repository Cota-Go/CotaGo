export type CatalogInvestment = {
  id: string; name: string; description: string; unitPriceCents: number;
  riskLevel: 'LOW' | 'MODERATE' | 'HIGH'; availableForPurchase: boolean;
  history: { illustrative: true; values: number[] }; simulated: true;
};

export async function getInvestmentCatalog(token: string): Promise<CatalogInvestment[]> {
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '') ?? '';
  let url: URL;
  try { url = new URL(base); } catch { throw new Error('Endereço da API inválido.'); }
  if (url.protocol !== 'https:' && !(__DEV__ && url.protocol === 'http:')) throw new Error('Endereço da API inválido.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${base}/api/investments`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal });
    if (!response.ok) throw new Error('Não foi possível consultar os investimentos.');
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || !('items' in data) || !Array.isArray(data.items)) throw new Error('Catálogo inválido.');
    const valid = data.items.every((item: unknown) => {
      if (!item || typeof item !== 'object') return false;
      const i = item as Record<string, unknown>;
      if (typeof i.id !== 'string' || typeof i.name !== 'string' || typeof i.description !== 'string' || !Number.isSafeInteger(i.unitPriceCents) || (i.unitPriceCents as number) < 1 || !['LOW', 'MODERATE', 'HIGH'].includes(String(i.riskLevel)) || typeof i.availableForPurchase !== 'boolean' || i.simulated !== true || !i.history || typeof i.history !== 'object') return false;
      const history = i.history as Record<string, unknown>;
      return history.illustrative === true && Array.isArray(history.values) && history.values.length >= 2 && history.values.length <= 200 && history.values.every((n: unknown) => typeof n === 'number' && Number.isFinite(n));
    });
    if (!valid) throw new Error('Catálogo inválido.');
    return data.items as CatalogInvestment[];
  } finally { clearTimeout(timeout); }
}
