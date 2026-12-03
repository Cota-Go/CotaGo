import { usePrivy } from '@privy-io/expo';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PasskeyLinkAction } from '@/components/passkey-actions';
import { ChargeExpiredError, clearIntent, loadIntent, makeIntent, orderRequest, saveIntent, shareBalanceRequest, type InvestmentOrder, type PurchaseIntent } from '@/services/investment-orders';

const money = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace('.', ',')}`;
const expirationDate = (value: unknown) => {
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString('pt-BR') : null;
};

function Action({ title, onPress, disabled = false, secondary = false }: { title: string; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, secondary && styles.secondary, disabled && styles.disabled, pressed && styles.pressed]}>
      <Text style={[styles.buttonText, secondary && styles.secondaryText]}>{title}</Text>
    </Pressable>
  );
}

export default function WalletScreen() {
  const { user, getAccessToken } = usePrivy();
  const [deferredPasskey, setDeferredPasskey] = useState(false);
  const [linkedPasskeyUserId, setLinkedPasskeyUserId] = useState<string | null>(null);
  if (!user) return null;
  const hasPasskey = user.linked_accounts.some((account) => account.type === 'passkey') || linkedPasskeyUserId === user.id;
  return <WalletContent key={user.id} userId={user.id} getAccessToken={getAccessToken} offerPasskey={!hasPasskey && !deferredPasskey} onPasskeyLinked={setLinkedPasskeyUserId} onPasskeyDeferred={() => setDeferredPasskey(true)} />;
}

function WalletContent({ userId, getAccessToken, offerPasskey, onPasskeyLinked, onPasskeyDeferred }: { userId: string; getAccessToken: () => Promise<string | null>; offerPasskey: boolean; onPasskeyLinked: (id: string) => void; onPasskeyDeferred: () => void }) {
  const [intent, setIntent] = useState<PurchaseIntent | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [storageError, setStorageError] = useState(false);
  const [reload, setReload] = useState(0);
  const [shareBalance, setShareBalance] = useState<string | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(true);
  const [balanceError, setBalanceError] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    loadIntent(userId).then((saved) => {
      if (active) { setIntent(saved); if (saved) setQuantity(saved.quantity); }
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
  const create = () => void run(async () => {
    if (!userId) throw new Error('Entre na sua conta para continuar.');
    const current = intent ?? makeIntent(quantity);
    // Salva antes de enviar: mesmo com timeout a tentativa continua recuperável.
    await saveIntent(userId, current);
    setIntent(current);
    const order = await orderRequest(await token(), '/api/orders', { method: 'POST', body: { quantity: current.quantity }, key: current.key });
    await rememberOrder(current, order);
  });
  const pay = () => void run(async () => {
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
  const refresh = () => void run(async () => {
    if (!intent?.order) return;
    const order = await orderRequest(await token(), `/api/orders/${encodeURIComponent(intent.order.id)}`);
    await rememberOrder(intent, order);
    if (order.status === 'PENDING_PAYMENT') setMessage('Ainda aguardamos a confirmação do pagamento fictício.');
    if (order.issuance?.status === 'CONFIRMED') await updateBalance();
  });
  const startOver = () => void run(async () => {
    const issuance = intent?.order?.issuance;
    const completed = intent?.order?.status === 'PAYMENT_CONFIRMED' && issuance?.status === 'CONFIRMED' && issuance.chainId === 84532 && /^0x[0-9a-fA-F]{64}$/.test(issuance.transactionHash ?? '');
    if (!completed && !intent?.chargeExpired) return;
    await clearIntent(userId);
    setIntent(null);
    setQuantity(1);
  });

  const order = intent?.order;
  const expiresAt = expirationDate(order?.expiresAt);
  const issuance = order?.issuance;
  const confirmed = issuance?.status === 'CONFIRMED' && issuance.chainId === 84532 && /^0x[0-9a-fA-F]{64}$/.test(issuance.transactionHash ?? '');
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <View style={styles.intro}>
        <Text style={styles.eyebrow}>CotaGo</Text>
        <Text accessibilityRole="header" style={styles.title}>Minha carteira</Text>
        <Text style={styles.text}>Faça uma compra de teste com dinheiro fictício. Nenhum Pix real será enviado.</Text>
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.cardTitle}>Minhas cotas</Text>
        {shareBalance !== null ? <Text style={styles.total}>{shareBalance} {shareBalance === '1' ? 'cota' : 'cotas'}</Text> : null}
        {balanceLoading ? <Text style={styles.text}>Consultando suas cotas...</Text> : null}
        {balanceError ? <Text accessibilityRole="alert" style={styles.text}>{shareBalance === null ? 'Não foi possível consultar suas cotas.' : 'Não foi possível atualizar. O saldo exibido é da última consulta.'}</Text> : null}
        <Text style={styles.text}>Cotas fictícias na rede de testes.</Text>
        <Action title="Atualizar cotas" disabled={balanceLoading} secondary onPress={() => void updateBalance()} />
      </View>
      {offerPasskey ? <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.cardTitle}>Quer criar uma chave de acesso?</Text>
        <Text style={styles.text}>Entre nas próximas vezes com o desbloqueio do aparelho, como digital, rosto ou PIN. Você pode continuar usando seu e-mail.</Text>
        <PasskeyLinkAction onLinked={onPasskeyLinked} />
        <Action title="Agora não" secondary onPress={onPasskeyDeferred} />
      </View> : null}
      {loading ? <View style={styles.card}><ActivityIndicator /><Text style={styles.text}>Preparando sua carteira...</Text></View> : null}
      {!loading && storageError ? <Action title="Tentar abrir carteira novamente" onPress={() => { setLoading(true); setStorageError(false); setMessage(''); setReload((n) => n + 1); }} /> : null}
      {!loading && !storageError && !intent ? (
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.cardTitle}>Simular compra de cotas</Text>
          <Text style={styles.text}>Escolha a quantidade. Mostraremos o valor da compra antes de você confirmar o pagamento fictício.</Text>
          <Text style={styles.label}>Quantidade de cotas</Text>
          <View style={styles.counter}>
            <Pressable accessibilityRole="button" accessibilityLabel="Diminuir quantidade de cotas" accessibilityState={{ disabled: busy || quantity <= 1 }} disabled={busy || quantity <= 1} onPress={() => setQuantity((n) => n - 1)} style={styles.counterButton}><Text style={styles.counterButtonText}>−</Text></Pressable>
            <Text accessibilityLabel={`${quantity} ${quantity === 1 ? 'cota' : 'cotas'}`} style={styles.counterValue}>{quantity}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Aumentar quantidade de cotas" accessibilityState={{ disabled: busy || quantity >= 10000 }} disabled={busy || quantity >= 10000} onPress={() => setQuantity((n) => n + 1)} style={styles.counterButton}><Text style={styles.counterButtonText}>+</Text></Pressable>
          </View>
          <Action title={busy ? 'Preparando...' : 'Gerar cobrança fictícia'} disabled={busy} onPress={create} />
        </View>
      ) : null}
      {!loading && intent && !order ? (
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.cardTitle}>Compra em preparação</Text>
          <Text style={styles.text}>Sua tentativa de {intent.quantity} {intent.quantity === 1 ? 'cota' : 'cotas'} foi guardada. Continue para recuperar a cobrança sem criar outra compra.</Text>
          <Action title={busy ? 'Buscando...' : 'Continuar compra'} disabled={busy} onPress={create} />
        </View>
      ) : null}
      {!loading && order ? (
        <View style={styles.card}>
          <Text style={styles.badge}>SIMULAÇÃO • DINHEIRO FICTÍCIO</Text>
          <Text accessibilityRole="header" style={styles.cardTitle}>{order.status === 'PAYMENT_CONFIRMED' ? 'Pagamento fictício confirmado' : intent.chargeExpired ? 'Cobrança fictícia vencida' : 'Cobrança fictícia criada'}</Text>
          <View style={styles.summaryRow}><Text style={styles.text}>Quantidade</Text><Text style={styles.amount}>{order.quantity} {order.quantity === 1 ? 'cota' : 'cotas'}</Text></View>
          <View style={styles.summaryRow}><Text style={styles.text}>Valor por cota</Text><Text style={styles.amount}>{money(order.unitPriceCents)}</Text></View>
          <View style={styles.summaryRow}><Text style={styles.text}>Valor total</Text><Text style={styles.total}>{money(order.amountCents)}</Text></View>
          {order.txid ? <Text selectable style={styles.reference}>Referência fictícia: {order.txid}</Text> : null}
          {expiresAt ? <Text style={styles.text}>Vencimento: {expiresAt}</Text> : null}
          {order.status === 'PAYMENT_CONFIRMED' ? <>
            {confirmed ? <>
              <Text accessibilityRole="header" style={styles.cardTitle}>Compra de teste concluída</Text>
              <Text style={styles.text}>Suas cotas fictícias foram registradas na rede de testes Base Sepolia.</Text>
              <Text style={styles.text}>Recibo: {order.quantity} {order.quantity === 1 ? 'cota' : 'cotas'} por {money(order.amountCents)}.</Text>
              <Text selectable style={styles.reference}>Transação na rede de testes: {issuance?.transactionHash}</Text>
            </> : issuance?.status === 'FAILED' ? <Text style={styles.text}>O pagamento fictício foi confirmado, mas a emissão não foi concluída. A operação precisa ser analisada; consulte o status novamente mais tarde.</Text>
              : <Text style={styles.text}>Pagamento fictício confirmado. Estamos aguardando a confirmação das cotas; sua compra ainda não foi concluída.</Text>}
            <Action title={busy ? 'Consultando...' : 'Consultar status'} disabled={busy} secondary onPress={refresh} />
            {confirmed ? <Action title="Simular nova compra" disabled={busy} onPress={startOver} /> : null}
          </> : intent.chargeExpired ? <>
            <Text style={styles.text}>Esta cobrança venceu e não pode mais ser paga. Você pode iniciar uma nova compra fictícia.</Text>
            <Action title="Simular nova compra" disabled={busy} onPress={startOver} />
            <Action title="Consultar status" disabled={busy} secondary onPress={refresh} />
          </> : <>
            <Text style={styles.text}>Esta cobrança não gera QR Code ou código Pix real. O pagamento abaixo usa apenas o saldo fictício do simulador.</Text>
            <Action title={busy ? 'Aguarde...' : 'Simular pagamento'} disabled={busy} onPress={pay} />
            <Action title="Consultar status" disabled={busy} secondary onPress={refresh} />
          </>}
        </View>
      ) : null}
      {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, gap: 20, paddingHorizontal: 20, paddingTop: 28, paddingBottom: 110, backgroundColor: '#f4f7fb' },
  intro: { gap: 10 },
  eyebrow: { color: '#2251a3', fontSize: 17, fontWeight: '700' },
  title: { color: '#14213d', fontSize: 28, fontWeight: '700' },
  text: { color: '#344054', fontSize: 17, lineHeight: 25, flexShrink: 1 },
  card: { gap: 16, padding: 20, borderWidth: 1, borderColor: '#d9e3f0', borderRadius: 16, backgroundColor: '#fff' },
  cardTitle: { color: '#14213d', fontSize: 21, fontWeight: '700' },
  label: { color: '#14213d', fontSize: 17, fontWeight: '600' },
  counter: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  counterButton: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#2251a3', borderRadius: 10 },
  counterButtonText: { color: '#2251a3', fontSize: 28 },
  counterValue: { minWidth: 32, color: '#14213d', textAlign: 'center', fontSize: 22, fontWeight: '700' },
  button: { alignItems: 'center', justifyContent: 'center', minHeight: 54, padding: 12, borderRadius: 10, backgroundColor: '#2251a3' },
  secondary: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#2251a3' },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  secondaryText: { color: '#2251a3' },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
  badge: { color: '#715000', fontSize: 13, fontWeight: '700' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, alignItems: 'baseline' },
  amount: { color: '#14213d', fontSize: 17, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  total: { color: '#14213d', fontSize: 21, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  reference: { color: '#4b5565', fontSize: 14, lineHeight: 20 },
  message: { color: '#8b351f', fontSize: 16, lineHeight: 24 },
});
