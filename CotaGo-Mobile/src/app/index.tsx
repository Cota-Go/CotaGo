import { usePrivy } from '@privy-io/expo';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { PasskeyLinkAction } from '@/components/passkey-actions';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, Chip, FeatureCard, IconTile, StatusMessage } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { HitTarget, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ChargeExpiredError, clearIntent, loadIntent, makeIntent, orderRequest, paymentHistoryRequest, saveIntent, shareBalanceRequest, type InvestmentOrder, type PaymentHistoryItem, type PurchaseIntent } from '@/services/investment-orders';

const money = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace('.', ',')}`;
const expirationDate = (value: unknown) => {
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString('pt-BR') : null;
};

function SummaryRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.summaryRow, { borderTopColor: theme.separator }]}>
      <Text color="textSecondary" style={styles.shrink}>{label}</Text>
      <Text variant={strong ? 'title3' : 'body'} emphasized style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

function StepperButton({ symbol, label, disabled, onPress }: { symbol: 'minus' | 'plus'; label: string; disabled: boolean; onPress: () => void }) {
  const theme = useTheme();
  const icon = { ios: symbol, android: symbol === 'minus' ? 'remove' : 'add', web: symbol === 'minus' ? 'remove' : 'add' } as SymbolViewProps['name'];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.stepperButton, { backgroundColor: theme.secondaryFill }, disabled && styles.faded, pressed && styles.pressed]}>
      <SymbolView name={icon} size={22} weight="semibold" tintColor={theme.secondaryText} />
    </Pressable>
  );
}

function HistoryStatus({ item }: { item: PaymentHistoryItem }) {
  if (item.paymentStatus === 'CONFIRMED') {
    if (item.issuanceStatus === 'CONFIRMED') return <Chip tone="success">Compra concluída</Chip>;
    if (item.issuanceStatus === 'FAILED') return <Chip tone="danger">Compra em análise</Chip>;
    return <Chip>Preparando suas cotas</Chip>;
  }
  if (item.paymentStatus === 'PROCESSING') return <Chip tone="warning">Pagamento em processamento</Chip>;
  return <Chip>Aguardando pagamento</Chip>;
}

const plural = (n: number | string) => (String(n) === '1' ? 'cota' : 'cotas');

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
  const [history, setHistory] = useState<PaymentHistoryItem[] | null>(null);
  const [historyCursor, setHistoryCursor] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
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
        if (order.issuance?.status === 'CONFIRMED') void updateBalance();
      } catch { if (active) setMessage('Não foi possível atualizar agora. Você pode consultar novamente.'); }
      finally { if (active) timer = setTimeout(poll, 5000); }
    };
    timer = setTimeout(poll, 5000);
    return () => { active = false; clearTimeout(timer); };
  }, [intent, userId, getAccessToken, updateBalance]);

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
  const theme = useTheme();
  const expired = !!intent?.chargeExpired;
  const processing = order?.paymentStatus === 'PROCESSING';
  const paid = order?.status === 'PAYMENT_CONFIRMED';

  // Ações do fluxo de compra ficam dentro do cartão do pedido. O rodapé é da barra de abas
  // (no iOS 26 ela flutua em Liquid Glass), então nada mais disputa esse espaço.
  const statusAction = <Button variant="secondary" title="Consultar status" loadingTitle="Consultando..." loading={busy} onPress={refresh} />;
  let actions = null;
  if (!loading && storageError) {
    actions = <Button title="Tentar abrir carteira novamente" onPress={() => { setLoading(true); setStorageError(false); setMessage(''); setReload((n) => n + 1); }} />;
  } else if (!loading && !intent) {
    actions = <Button title="Gerar cobrança fictícia" loadingTitle="Preparando..." loading={busy} onPress={create} />;
  } else if (!loading && intent && !order) {
    actions = <Button title="Continuar compra" loadingTitle="Buscando..." loading={busy} onPress={create} />;
  } else if (!loading && order) {
    actions = paid ? <>
      {confirmed ? <Button title="Simular nova compra" disabled={busy} onPress={startOver} /> : null}
      {statusAction}
    </> : processing ? statusAction : expired ? <>
      <Button title="Simular nova compra" disabled={busy} onPress={startOver} />
      <Button variant="secondary" title="Consultar status" disabled={busy} onPress={refresh} />
    </> : <>
      <Button title="Simular pagamento" loadingTitle="Aguarde..." loading={busy} onPress={pay} />
      <Button variant="secondary" title="Consultar status" disabled={busy} onPress={refresh} />
    </>;
  }

  const orderSymbol: SymbolViewProps['name'] = confirmed
    ? { ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' }
    : paid || processing
      ? { ios: 'hourglass', android: 'hourglass_empty', web: 'hourglass_empty' }
      : expired
        ? { ios: 'clock.badge.xmark', android: 'timer_off', web: 'timer_off' }
        : { ios: 'doc.text.fill', android: 'receipt_long', web: 'receipt_long' };

  return (
    <Screen hero>
      <View style={styles.intro}>
        <Text variant="eyebrow">CotaGo</Text>
        <Text variant="largeTitle" accessibilityRole="header">Minha carteira</Text>
        <Text color="textSecondary">Ambiente de demonstração: pagamentos e investimentos são simulados.</Text>
      </View>

      <FeatureCard>
        <View style={styles.featureTop}>
          <Text variant="subheadline" emphasized style={{ color: theme.featureTextSecondary }} accessibilityRole="header">Minhas cotas</Text>
          <Chip tone="feature" symbol={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }}>Simulação</Chip>
        </View>
        {shareBalance !== null ? (
          <View style={styles.balance}>
            <Text variant="amount" style={[styles.featureAmount, { color: theme.featureText }]}>{shareBalance}</Text>
            <Text variant="title3" style={{ color: theme.featureTextSecondary }}>{plural(shareBalance)}</Text>
          </View>
        ) : null}
        {balanceLoading ? <View style={styles.inline}><ActivityIndicator color={theme.featureAccent} /><Text style={{ color: theme.featureTextSecondary }}>Consultando suas cotas...</Text></View> : null}
        {balanceError ? <Text variant="callout" accessibilityRole="alert" style={{ color: theme.featureAccent }}>{shareBalance === null ? 'Não foi possível consultar suas cotas.' : 'Não foi possível atualizar. O saldo exibido é da última consulta.'}</Text> : null}
        <View style={styles.featureBottom}>
          <Text variant="footnote" style={[styles.shrink, { color: theme.featureTextSecondary }]}>Fundo CotaGo · dinheiro fictício</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Atualizar cotas"
            accessibilityState={{ disabled: balanceLoading }}
            disabled={balanceLoading}
            onPress={() => void updateBalance()}
            style={({ pressed }) => [styles.featureButton, { backgroundColor: theme.featureChip }, (pressed || balanceLoading) && styles.pressed]}>
            <SymbolView name={{ ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' }} size={16} weight="semibold" tintColor={theme.featureText} />
            <Text variant="subheadline" emphasized style={{ color: theme.featureText }}>Atualizar</Text>
          </Pressable>
        </View>
      </FeatureCard>

      <Card style={styles.rowCard}>
        <IconTile symbol={{ ios: 'building.columns.fill', android: 'account_balance', web: 'account_balance' }} />
        <View style={styles.shrink}>
          <Text variant="footnote">Investimento disponível</Text>
          <Text variant="headline">Fundo CotaGo</Text>
          <Text variant="subheadline" color="textSecondary">O valor será apresentado antes da confirmação.</Text>
        </View>
      </Card>

      {loading ? (
        <Card style={styles.centered}>
          <ActivityIndicator color={theme.tint} />
          <Text color="textSecondary">Preparando sua carteira...</Text>
        </Card>
      ) : null}

      {!loading && storageError ? actions : null}

      {!loading && !storageError && !intent ? (
        <Card>
          <CardHeader
            symbol={{ ios: 'cart.fill', android: 'shopping_cart', web: 'shopping_cart' }}
            title="Simular compra de cotas"
            description="Escolha a quantidade. Mostraremos o valor antes da confirmação."
          />
          <Text variant="subheadline" emphasized color="textSecondary">Quantidade de cotas</Text>
          <View style={[styles.stepper, { backgroundColor: theme.background, borderColor: theme.separator }]}>
            <StepperButton symbol="minus" label="Diminuir quantidade de cotas" disabled={busy || quantity <= 1} onPress={() => setQuantity((n) => n - 1)} />
            <View style={styles.stepperValue}>
              <Text variant="amount" accessibilityLabel={`${quantity} ${plural(quantity)}`}>{quantity}</Text>
              <Text variant="footnote">{plural(quantity)}</Text>
            </View>
            <StepperButton symbol="plus" label="Aumentar quantidade de cotas" disabled={busy || quantity >= 10000} onPress={() => setQuantity((n) => n + 1)} />
          </View>
          {actions}
        </Card>
      ) : null}

      {!loading && intent && !order ? (
        <Card>
          <CardHeader
            symbol={{ ios: 'hourglass', android: 'hourglass_empty', web: 'hourglass_empty' }}
            title="Compra em preparação"
            description={`Sua tentativa de ${intent.quantity} ${plural(intent.quantity)} foi guardada. Continue para recuperar a cobrança sem criar outra compra.`}
          />
          {actions}
        </Card>
      ) : null}

      {!loading && order ? (
        <Card>
          <Chip symbol={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }}>Simulação • dinheiro fictício</Chip>
          <View style={styles.orderHeader}>
            <SymbolView name={orderSymbol} size={26} tintColor={confirmed ? theme.success : expired && !paid ? theme.danger : theme.tint} />
            <Text variant="title3" accessibilityRole="header" style={styles.shrink}>
              {paid ? 'Pagamento confirmado' : processing ? 'Pagamento em processamento' : expired ? 'Cobrança vencida' : 'Confira sua compra'}
            </Text>
          </View>

          <View style={styles.total}>
            <Text variant="footnote">Valor total</Text>
            <Text variant="amount">{money(order.amountCents)}</Text>
          </View>

          <View>
            <SummaryRow label="Quantidade" value={`${order.quantity} ${plural(order.quantity)}`} />
            <SummaryRow label="Valor por cota" value={money(order.unitPriceCents)} />
            {expiresAt ? <SummaryRow label="Vencimento" value={expiresAt} /> : null}
          </View>

          {paid ? (
            confirmed ? <>
              <StatusMessage tone="success">{`Compra de teste concluída. Suas cotas já estão disponíveis na carteira. Recibo: ${order.quantity} ${plural(order.quantity)} por ${money(order.amountCents)}.`}</StatusMessage>
              <Button variant="plain" size="regular" title={showDetails ? 'Ocultar detalhes' : 'Ver detalhes'} onPress={() => setShowDetails(!showDetails)} />
              {showDetails ? (
                <View style={[styles.details, { backgroundColor: theme.background }]}>
                  <Text variant="footnote" selectable>Pagamento de teste: {order.txid}</Text>
                  <Text variant="footnote" selectable>Rede: Base Sepolia · Transação: {issuance?.transactionHash}</Text>
                </View>
              ) : null}
            </> : issuance?.status === 'FAILED'
              ? <StatusMessage tone="danger">O pagamento fictício foi confirmado, mas a emissão não foi concluída. A operação precisa ser analisada; consulte o status novamente mais tarde.</StatusMessage>
              : <View style={styles.inline}><ActivityIndicator color={theme.tint} /><Text color="textSecondary" style={styles.shrink}>Pagamento fictício confirmado. Estamos aguardando a confirmação das cotas; sua compra ainda não foi concluída.</Text></View>
          ) : processing ? (
            <View style={styles.inline}><ActivityIndicator color={theme.tint} /><Text color="textSecondary" style={styles.shrink}>Estamos processando seu pagamento. Você pode acompanhar por aqui.</Text></View>
          ) : expired ? (
            <StatusMessage tone="danger">Esta cobrança venceu e não pode mais ser paga. Você pode iniciar uma nova compra fictícia.</StatusMessage>
          ) : (
            <Text variant="callout" color="textSecondary">O pagamento usará apenas dinheiro fictício.</Text>
          )}
          <View style={styles.actionStack}>{actions}</View>
        </Card>
      ) : null}

      {message ? <StatusMessage role="alert">{message}</StatusMessage> : null}

      {offerPasskey ? (
        <Card>
          <CardHeader
            symbol={{ ios: 'faceid', android: 'fingerprint', web: 'fingerprint' }}
            title="Quer criar uma chave de acesso?"
            description="Entre nas próximas vezes com o desbloqueio do aparelho, como digital, rosto ou PIN. Você pode continuar usando seu e-mail."
          />
          <View style={styles.tight}>
            <PasskeyLinkAction onLinked={onPasskeyLinked} />
            <Button variant="plain" title="Agora não" onPress={onPasskeyDeferred} />
          </View>
        </Card>
      ) : null}


      <Card>
        <CardHeader symbol={{ ios: 'clock.arrow.circlepath', android: 'history', web: 'history' }} title="Histórico de compras" />
        {historyLoading && history === null ? <View style={styles.inline}><ActivityIndicator color={theme.tint} /><Text color="textSecondary">Carregando histórico...</Text></View> : null}
        {historyError ? <StatusMessage tone="danger" role="alert">Não foi possível atualizar o histórico.</StatusMessage> : null}
        {history !== null && history.length === 0 ? <Text color="textSecondary">Você ainda não tem compras nesta página.</Text> : null}
        {history && history.length > 0 ? (
          <View>
            {history.map((item) => (
              <View key={item.id} style={[styles.historyRow, { borderTopColor: theme.separator }]}>
                <View style={[styles.shrink, styles.historyText]}>
                  <Text variant="headline">{item.quantity} {plural(item.quantity)}</Text>
                  <Text variant="footnote">{expirationDate(item.createdAt) ?? 'Data indisponível'}</Text>
                  <HistoryStatus item={item} />
                </View>
                <Text variant="headline" style={styles.amountText}>{money(item.amountCents)}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <Button variant="secondary" size="regular" title="Atualizar histórico" loadingTitle="Atualizando..." loading={historyLoading} onPress={() => void updateHistory()} />
        {historyCursor ? <Button variant="plain" size="regular" title="Ver compras anteriores" disabled={historyLoading} onPress={() => void updateHistory(historyCursor)} /> : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: 10, paddingTop: 8, paddingBottom: 4 },
  shrink: { flexShrink: 1 },
  tight: { gap: 4 },
  actionStack: { gap: 10 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  centered: { alignItems: 'center', paddingVertical: 32 },
  featureTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  featureAmount: { fontSize: 56, lineHeight: 62, letterSpacing: -2 },
  featureBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 4 },
  featureButton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: HitTarget.minimum, paddingHorizontal: 16, borderRadius: Radius.capsule },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  historyText: { gap: 4 },
  balance: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: Radius.field + 6,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  stepperButton: {
    width: HitTarget.large,
    height: HitTarget.large,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.capsule,
  },
  stepperValue: { alignItems: 'center' },
  faded: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
  orderHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  total: { gap: 2 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  summaryValue: { flexShrink: 1, textAlign: 'right' },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  amountText: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  details: { gap: 6, padding: 12, borderRadius: Radius.field },
});
