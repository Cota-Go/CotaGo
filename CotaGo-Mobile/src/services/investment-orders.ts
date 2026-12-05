import * as SecureStore from 'expo-secure-store';
import QuickCrypto from 'react-native-quick-crypto';

export type InvestmentOrder = {
  id: string;
  investmentId?: string;
  investmentName?: string;
  quantity: number;
  unitPriceCents: number;
  amountCents: number;
  status: 'PENDING_PAYMENT' | 'PAYMENT_CONFIRMED';
  paymentStatus?: 'AWAITING_PAYMENT' | 'PROCESSING' | 'CONFIRMED';
  txid: string | null;
  expiresAt?: string | null;
  issuance?: {
    status: 'PENDING' | 'PREPARING' | 'SIGNED' | 'CONFIRMED' | 'FAILED';
    chainId: number | null;
    transactionHash: string | null;
  } | null;
  simulated: true;
};

export type PaymentHistoryItem = { id: string; investmentId?: string; investmentName?: string; createdAt: string; quantity: number; amountCents: number; paymentStatus: 'AWAITING_PAYMENT' | 'PROCESSING' | 'CONFIRMED'; issuanceStatus: string | null };
export async function paymentHistoryRequest(token: string, cursor?: string): Promise<{ items: PaymentHistoryItem[]; nextCursor: string | null }> {
  if (!apiUrl) throw new Error('Não foi possível consultar o histórico.');
  const url = new URL(apiUrl);
  if (url.protocol !== 'https:' && !(__DEV__ && url.protocol === 'http:')) throw new Error('Endereço da API inválido.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${apiUrl}/api/orders?limit=20${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal });
    if (!response.ok) throw new Error('Não foi possível consultar o histórico.');
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || !('items' in data) || !Array.isArray(data.items) || !('nextCursor' in data) || (data.nextCursor !== null && typeof data.nextCursor !== 'string') || !data.items.every(item => item && typeof item.id === 'string' && typeof item.createdAt === 'string' && typeof item.amountCents === 'number' && typeof item.quantity === 'number' && ['AWAITING_PAYMENT', 'PROCESSING', 'CONFIRMED'].includes(item.paymentStatus))) throw new Error('Não foi possível validar o histórico.');
    return data as { items: PaymentHistoryItem[]; nextCursor: string | null };
  } finally { clearTimeout(timeout); }
}

export type PurchaseIntent = { key: string; quantity: number; investmentId?: string; order?: InvestmentOrder; chargeExpired?: boolean };

export class ChargeExpiredError extends Error {
  constructor() {
    super('Esta cobrança fictícia venceu e não pode mais ser paga. Você pode iniciar uma nova compra.');
    this.name = 'ChargeExpiredError';
  }
}

const apiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '') ?? '';

export type InvestmentPosition = { investmentId: string; name: string; quantity: string };
export async function positionsRequest(token: string): Promise<InvestmentPosition[]> {
  let url: URL;
  try { url = new URL(apiUrl); } catch { throw new Error('Endereço da API inválido.'); }
  if (url.protocol !== 'https:' && !(__DEV__ && url.protocol === 'http:')) throw new Error('Endereço da API inválido.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${apiUrl}/api/wallets/me/positions`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal });
    if (!response.ok) throw new Error('Não foi possível consultar suas cotas.');
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || !('items' in data) || !Array.isArray(data.items) || !('network' in data) || data.network !== 'base-sepolia' || !('simulated' in data) || data.simulated !== true || !data.items.every(i => i && typeof i.investmentId === 'string' && typeof i.name === 'string' && typeof i.quantity === 'string' && /^(0|[1-9][0-9]*)$/.test(i.quantity))) throw new Error('Resposta de cotas inválida.');
    return data.items as InvestmentPosition[];
  } finally { clearTimeout(timeout); }
}

export async function shareBalanceRequest(token: string): Promise<string> {
  if (!apiUrl) throw new Error('Configure o endereço da API para continuar.');
  let url: URL;
  try { url = new URL(apiUrl); } catch { throw new Error('O endereço da API é inválido.'); }
  if (url.protocol !== 'https:' && !(__DEV__ && url.protocol === 'http:')) throw new Error('O endereço da API precisa usar HTTPS.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${apiUrl}/api/wallets/me/shares`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal });
    if (response.status === 401) throw new Error('Sua sessão expirou. Entre novamente.');
    if (!response.ok) throw new Error('Não foi possível consultar suas cotas.');
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || !('quantity' in data) || typeof data.quantity !== 'string' || !/^(0|[1-9][0-9]*)$/.test(data.quantity) || !('network' in data) || data.network !== 'base-sepolia' || !('simulated' in data) || data.simulated !== true) throw new Error('Não foi possível validar o saldo de cotas.');
    return data.quantity;
  } finally { clearTimeout(timeout); }
}

function storageKey(userId: string) {
  return `purchase_${QuickCrypto.createHash('sha256').update(`${apiUrl}:${userId}`).digest('hex')}`;
}

export function makeIntent(quantity: number, investmentId = 'cotago-legacy'): PurchaseIntent {
  return { key: QuickCrypto.randomUUID(), quantity, investmentId };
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
  if (order.issuance != null) {
    const issuance = order.issuance;
    if (!['PENDING', 'PREPARING', 'SIGNED', 'CONFIRMED', 'FAILED'].includes(issuance.status) ||
        (issuance.chainId !== null && !Number.isInteger(issuance.chainId)) ||
        (issuance.transactionHash !== null && !/^0x[0-9a-fA-F]{64}$/.test(issuance.transactionHash)) ||
        (issuance.status === 'CONFIRMED' && (issuance.chainId !== 84532 || !issuance.transactionHash))) {
      throw new Error('Não foi possível validar o estado da emissão. Consulte novamente.');
    }
  }
  return order as InvestmentOrder;
}
