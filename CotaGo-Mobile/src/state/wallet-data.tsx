import { usePrivy } from '@privy-io/expo';
import { createContext, type ReactNode, use, useCallback, useEffect, useRef, useState } from 'react';

import {
  ChargeExpiredError, clearIntent, loadIntent, makeIntent, orderRequest, paymentHistoryRequest, positionsRequest, saveIntent, shareBalanceRequest,
  type InvestmentOrder, type InvestmentPosition, type PaymentHistoryItem, type PurchaseIntent,
} from '@/services/investment-orders';

/**
 * Estado da carteira compartilhado pelas abas (Início, Carteira, Investir, Extrato).
 * Tudo vem da API: saldo de cotas, histórico de compras e o pedido em andamento.
 * A lógica de compra (intenção salva antes do envio, chave de idempotência, polling do
 * pagamento e da emissão) é a mesma da antiga tela única da carteira.
 */
type WalletData = {
  userId: string;
  shareBalance: string | null;
  balanceLoading: boolean;
  balanceError: boolean;
  updateBalance: () => Promise<void>;
  positions: InvestmentPosition[] | null;
  positionsLoading: boolean;
  positionsError: boolean;
  updatePositions: () => Promise<void>;

  history: PaymentHistoryItem[] | null;
  historyCursor: string | null;
  historyLoading: boolean;
  historyError: boolean;
  updateHistory: (cursor?: string) => Promise<void>;

  intent: PurchaseIntent | null;
  quantity: number;
  setQuantity: (value: number | ((current: number) => number)) => void;
  investmentId: string;
  setInvestmentId: (id: string) => void;
  loading: boolean;
  busy: boolean;
  message: string;
  storageError: boolean;
  retryStorage: () => void;
  /** Compra concluída: pagamento confirmado e cotas emitidas na rede. */
  confirmed: boolean;
  create: () => Promise<void>;
  pay: () => Promise<void>;
  refresh: () => Promise<void>;
  startOver: () => Promise<void>;
};

const WalletDataContext = createContext<WalletData | null>(null);

export function useWalletData(): WalletData {
  const value = use(WalletDataContext);
  if (!value) throw new Error('WalletDataProvider ausente');
  return value;
}

export function WalletDataProvider({ children }: { children: ReactNode }) {
  const { user, getAccessToken } = usePrivy();
  if (!user) return <>{children}</>;
  return <WalletDataContent key={user.id} userId={user.id} getAccessToken={getAccessToken}>{children}</WalletDataContent>;
}

function WalletDataContent({ userId, getAccessToken, children }: { userId: string; getAccessToken: () => Promise<string | null>; children: ReactNode }) {
  const [intent, setIntent] = useState<PurchaseIntent | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [investmentId, setInvestmentId] = useState('cotago-legacy');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [storageError, setStorageError] = useState(false);
  const [reload, setReload] = useState(0);
  const [shareBalance, setShareBalance] = useState<string | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(true);
  const [balanceError, setBalanceError] = useState(false);
  const [positions, setPositions] = useState<InvestmentPosition[] | null>(null);
  const [positionsLoading, setPositionsLoading] = useState(true);
  const [positionsError, setPositionsError] = useState(false);
  const [history, setHistory] = useState<PaymentHistoryItem[] | null>(null);
  const [historyCursor, setHistoryCursor] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const lock = useRef(false);

  const updateHistory = useCallback(async (cursor?: string) => {
    setHistoryLoading(true); setHistoryError(false);
    try {
      const accessToken = await getAccessToken();
      if (!accessToken) throw new Error('Sessão indisponível');
      const page = await paymentHistoryRequest(accessToken, cursor);
      setHistory(page.items); setHistoryCursor(page.nextCursor);
    } catch { setHistoryError(true); }
    finally { setHistoryLoading(false); }
  }, [getAccessToken]);

  useEffect(() => {
    const timer = setTimeout(() => { void updateHistory(); }, 0);
    return () => clearTimeout(timer);
  }, [updateHistory, intent?.order?.status, intent?.order?.paymentStatus, intent?.order?.issuance?.status]);

  useEffect(() => {
    let active = true;
    loadIntent(userId).then((saved) => {
      if (active) { setIntent(saved); if (saved) { setQuantity(saved.quantity); setInvestmentId(saved.investmentId ?? 'cotago-legacy'); } }
    }).catch(() => {
      if (active) { setStorageError(true); setMessage('Não foi possível recuperar sua compra neste aparelho. Tente abrir a carteira novamente.'); }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId, reload]);

  const updateBalance = useCallback(async () => {
    setBalanceLoading(true);
    setBalanceError(false);
    try {
      const accessToken = await getAccessToken();
      if (!accessToken) throw new Error('Sessão indisponível');
      setShareBalance(await shareBalanceRequest(accessToken));
    } catch { setBalanceError(true); }
    finally { setBalanceLoading(false); }
  }, [getAccessToken]);

  const updatePositions = useCallback(async () => {
    setPositionsLoading(true); setPositionsError(false);
    try {
      const accessToken = await getAccessToken();
      if (!accessToken) throw new Error('Sessão indisponível');
      setPositions(await positionsRequest(accessToken));
    } catch { setPositionsError(true); }
    finally { setPositionsLoading(false); }
  }, [getAccessToken]);

  useEffect(() => {
    const timer = setTimeout(() => { void updatePositions(); }, 0);
    return () => clearTimeout(timer);
  }, [updatePositions]);

  useEffect(() => {
    if (!intent?.order || (intent.order.paymentStatus !== 'PROCESSING' && !(intent.order.status === 'PAYMENT_CONFIRMED' && intent.order.issuance?.status !== 'CONFIRMED' && intent.order.issuance?.status !== 'FAILED'))) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        if (lock.current) return;
        const accessToken = await getAccessToken();
        if (!accessToken) return;
        const order = await orderRequest(accessToken, `/api/orders/${encodeURIComponent(intent.order!.id)}`);
        if (!active || lock.current) return;
        const next = { ...intent, order, chargeExpired: false };
        await saveIntent(userId, next);
        if (active) setIntent(next);
        if (order.issuance?.status === 'CONFIRMED') { void updateBalance(); void updatePositions(); }
      } catch { if (active) setMessage('Não foi possível atualizar agora. Você pode consultar novamente.'); }
      finally { if (active) timer = setTimeout(poll, 5000); }
    };
    timer = setTimeout(poll, 5000);
    return () => { active = false; clearTimeout(timer); };
  }, [intent, userId, getAccessToken, updateBalance, updatePositions]);

  useEffect(() => {
    let active = true;
    getAccessToken().then((accessToken) => {
      if (!accessToken) throw new Error('Sessão indisponível');
      return shareBalanceRequest(accessToken);
    }).then((balance) => { if (active) setShareBalance(balance); })
      .catch(() => { if (active) setBalanceError(true); })
      .finally(() => { if (active) setBalanceLoading(false); });
    return () => { active = false; };
  }, [getAccessToken]);

  const run = useCallback(async (work: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setMessage('');
    try { await work(); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível concluir. Tente novamente.'); }
    finally { lock.current = false; setBusy(false); }
  }, []);

  const token = async () => {
    const value = await getAccessToken();
    if (!value) throw new Error('Sua sessão expirou. Entre novamente.');
    return value;
  };
  const rememberOrder = async (current: PurchaseIntent, order: InvestmentOrder) => {
    const next = { ...current, order, chargeExpired: order.status === 'PAYMENT_CONFIRMED' ? false : current.chargeExpired };
    await saveIntent(userId, next);
    setIntent(next);
  };
  const create = () => run(async () => {
    if (!userId) throw new Error('Entre na sua conta para continuar.');
    const current = intent ?? makeIntent(quantity, investmentId);
    // Salva antes de enviar: mesmo com timeout a tentativa continua recuperável.
    await saveIntent(userId, current);
    setIntent(current);
    const order = await orderRequest(await token(), '/api/orders', { method: 'POST', body: { quantity: current.quantity, investmentId: current.investmentId ?? 'cotago-legacy' }, key: current.key });
    await rememberOrder(current, order);
  });
  const pay = () => run(async () => {
    if (!intent?.order) return;
    let order: InvestmentOrder;
    try {
      order = await orderRequest(await token(), `/api/orders/${encodeURIComponent(intent.order.id)}/pay`, { method: 'POST' });
    } catch (error) {
      if (!(error instanceof ChargeExpiredError)) throw error;
      const expired = { ...intent, chargeExpired: true };
      await saveIntent(userId, expired);
      setIntent(expired);
      setMessage(error.message);
      return;
    }
    await rememberOrder(intent, order);
    if (order.status === 'PENDING_PAYMENT') setMessage('Pagamento solicitado. Consulte o status para acompanhar a confirmação.');
  });
  const refresh = () => run(async () => {
    if (!intent?.order) return;
    const order = await orderRequest(await token(), `/api/orders/${encodeURIComponent(intent.order.id)}`);
    await rememberOrder(intent, order);
    if (order.status === 'PENDING_PAYMENT') setMessage('Ainda aguardamos a confirmação do pagamento fictício.');
    if (order.issuance?.status === 'CONFIRMED') await Promise.all([updateBalance(), updatePositions()]);
  });
  const startOver = () => run(async () => {
    const issuance = intent?.order?.issuance;
    const completed = intent?.order?.status === 'PAYMENT_CONFIRMED' && issuance?.status === 'CONFIRMED' && issuance.chainId === 84532 && /^0x[0-9a-fA-F]{64}$/.test(issuance.transactionHash ?? '');
    if (!completed && !intent?.chargeExpired) return;
    await clearIntent(userId);
    setIntent(null);
    setQuantity(1);
  });

  const issuance = intent?.order?.issuance;
  const confirmed = issuance?.status === 'CONFIRMED' && issuance.chainId === 84532 && /^0x[0-9a-fA-F]{64}$/.test(issuance.transactionHash ?? '');

  const value: WalletData = {
    userId, shareBalance, balanceLoading, balanceError, updateBalance, positions, positionsLoading, positionsError, updatePositions,
    history, historyCursor, historyLoading, historyError, updateHistory,
    intent, quantity, setQuantity, investmentId, setInvestmentId, loading, busy, message, storageError,
    retryStorage: () => { setLoading(true); setStorageError(false); setMessage(''); setReload((n) => n + 1); },
    confirmed, create, pay, refresh, startOver,
  };
  return <WalletDataContext value={value}>{children}</WalletDataContext>;
}
