import * as SecureStore from 'expo-secure-store';
import QuickCrypto from 'react-native-quick-crypto';

export type InvestmentOrder = {
  id: string;
  quantity: number;
  unitPriceCents: number;
  amountCents: number;
  status: 'PENDING_PAYMENT' | 'PAYMENT_CONFIRMED';
  txid: string | null;
  expiresAt?: string | null;
  simulated: true;
};

export type PurchaseIntent = { key: string; quantity: number; order?: InvestmentOrder; chargeExpired?: boolean };

export class ChargeExpiredError extends Error {
  constructor() {
    super('Esta cobrança fictícia venceu e não pode mais ser paga. Você pode iniciar uma nova compra.');
    this.name = 'ChargeExpiredError';
  }
}

const apiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '') ?? '';

function storageKey(userId: string) {
  return `purchase_${QuickCrypto.createHash('sha256').update(`${apiUrl}:${userId}`).digest('hex')}`;
}

export function makeIntent(quantity: number): PurchaseIntent {
  return { key: QuickCrypto.randomUUID(), quantity };
}

export async function loadIntent(userId: string): Promise<PurchaseIntent | null> {
  const value = await SecureStore.getItemAsync(storageKey(userId));
  if (!value) return null;
  const intent: unknown = JSON.parse(value);
  if (!intent || typeof intent !== 'object' || !('key' in intent) || typeof intent.key !== 'string' ||
      !('quantity' in intent) || typeof intent.quantity !== 'number' || !Number.isInteger(intent.quantity) || intent.quantity < 1) {
    throw new Error('Não foi possível recuperar a compra neste aparelho.');
  }
  return intent as PurchaseIntent;
}

export async function saveIntent(userId: string, intent: PurchaseIntent): Promise<void> {
  await SecureStore.setItemAsync(storageKey(userId), JSON.stringify(intent));
}

export async function clearIntent(userId: string): Promise<void> {
  await SecureStore.deleteItemAsync(storageKey(userId));
}

export async function orderRequest(token: string, path: string, options: { method?: 'POST'; body?: unknown; key?: string } = {}): Promise<InvestmentOrder> {
  if (!apiUrl) throw new Error('Configure o endereço da API para continuar.');
  let url: URL;
  try { url = new URL(apiUrl); } catch { throw new Error('O endereço da API é inválido.'); }
  if (url.protocol !== 'https:' && !(__DEV__ && url.protocol === 'http:')) throw new Error('O endereço da API precisa usar HTTPS.');
  let response: Response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    response = await fetch(`${apiUrl}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.key ? { 'Idempotency-Key': options.key } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new Error('Não foi possível confirmar a resposta. Verifique a rede e tente novamente; sua compra ficará guardada.');
  } finally { clearTimeout(timeout); }
  if (!response.ok) {
    if (response.status === 401) throw new Error('Sua sessão expirou. Entre novamente.');
    if (response.status === 409) {
      const error: unknown = await response.json().catch(() => null);
      if (error && typeof error === 'object' && 'code' in error && error.code === 'CHARGE_EXPIRED') throw new ChargeExpiredError();
      throw new Error('Operação não concluída. Confira o saldo fictício ou tente novamente.');
    }
    throw new Error('Não foi possível concluir a operação. Tente novamente.');
  }
  const result: unknown = await response.json();
  if (!result || typeof result !== 'object' || !('order' in result) || !result.order || typeof result.order !== 'object') throw new Error('A resposta da API é inválida.');
  const order = result.order as Partial<InvestmentOrder>;
  if (typeof order.id !== 'string' || typeof order.quantity !== 'number' || typeof order.unitPriceCents !== 'number' ||
      typeof order.amountCents !== 'number' || !['PENDING_PAYMENT', 'PAYMENT_CONFIRMED'].includes(order.status ?? '') || order.simulated !== true) {
    throw new Error('A resposta da API é inválida.');
  }
  return order as InvestmentOrder;
}
