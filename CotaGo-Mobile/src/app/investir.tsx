import { useRouter } from 'expo-router';
import { Check, CircleCheckBig, Landmark, Minus, Plus, RefreshCw, Timer } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Badge, Card, IconTile, SecurityBadge, StatusMessage } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { dateTime, money, plural, shorten } from '@/components/wallet/format';
import { HitTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { InvestmentOrder } from '@/services/investment-orders';
import { useWalletData } from '@/state/wallet-data';

const QUICK_AMOUNTS = [1, 5, 10, 20];
const MAX_QUANTITY = 10000;

/**
 * Investir (DESIGN.md, seção 6), adaptado ao que a API oferece:
 * 1. fundo · 2. quantidade de cotas · 3. revisão (o pedido é criado e a API devolve o valor)
 * · 4. pagamento com Pix simulado. Depois, a tela de sucesso com o comprovante.
 */
export default function InvestScreen() {
  const theme = useTheme();
  const wallet = useWalletData();
  const { intent, loading, storageError, message } = wallet;
  const order = intent?.order;
  const [choosing, setChoosing] = useState<'fund' | 'quantity'>('fund');
  const [reviewedOrderId, setReviewedOrderId] = useState<string | null>(null);

  const paid = order?.status === 'PAYMENT_CONFIRMED';
  const awaiting = !!order && !paid && order.paymentStatus !== 'PROCESSING' && !intent?.chargeExpired;
  const step = !intent ? (choosing === 'fund' ? 1 : 2) : !order ? 2 : awaiting && reviewedOrderId !== order.id ? 3 : 4;

  const titles = { 1: 'Escolha o investimento', 2: 'Quantas cotas?', 3: 'Revise sua compra', 4: 'Pague com Pix' } as const;
  const onBack = step === 2 && !intent ? () => setChoosing('fund') : step === 4 && awaiting ? () => setReviewedOrderId(null) : undefined;

  let body;
  if (loading) {
    body = <Card style={styles.centered}><ActivityIndicator color={theme.terracottaStrong} /><Text color="inkMuted">Preparando sua compra...</Text></Card>;
  } else if (storageError) {
    body = <Button title="Tentar abrir carteira novamente" onPress={wallet.retryStorage} />;
  } else if (order && paid) {
    return <PurchaseResult order={order} onRestart={setChoosing} />;
  } else if (step === 1) {
    body = <ChooseFund onContinue={() => setChoosing('quantity')} />;
  } else if (step === 2) {
    body = <ChooseQuantity />;
  } else if (step === 3 && order) {
    body = <Review order={order} onContinue={() => setReviewedOrderId(order.id)} />;
  } else if (order) {
    body = <PixPayment order={order} />;
  }

  return (
    <Screen
      onBack={onBack}
      header={
        <View style={styles.header}>
          <Text variant="labelStrong" color="terracottaDeep">Passo {step} de 4</Text>
          <Text variant="title" accessibilityRole="header">{titles[step as 1 | 2 | 3 | 4]}</Text>
          <Progress step={step} />
        </View>
      }>
      {body}
      {message ? <StatusMessage role="alert">{message}</StatusMessage> : null}
    </Screen>
  );
}

function Progress({ step }: { step: number }) {
  const theme = useTheme();
  return (
    <View style={styles.progress} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[1, 2, 3, 4].map((n) => <View key={n} style={[styles.progressSegment, { backgroundColor: n <= step ? theme.ink : 'rgba(35, 31, 28, 0.14)' }]} />)}
    </View>
  );
}

function ChooseFund({ onContinue }: { onContinue: () => void }) {
  const theme = useTheme();
  return <>
    <Text color="inkMuted">Por enquanto há um fundo disponível. Ele já está selecionado.</Text>
    <Card style={[styles.selected, { borderColor: theme.ink }]} accessibilityRole="radio" accessibilityState={{ checked: true }} accessible>
      <View style={styles.row}>
        <IconTile icon={Landmark} dark />
        <View style={styles.grow}>
          <Text variant="section">Fundo CotaGo</Text>
          <Text variant="callout" color="inkMuted">Cotas emitidas na rede de testes Base Sepolia.</Text>
        </View>
        <View style={[styles.check, { backgroundColor: theme.ink }]}><Check size={18} color={theme.onInk} strokeWidth={3} /></View>
      </View>
      <Badge tone="accent">Simulação • dinheiro fictício</Badge>
    </Card>
    <Button title="Continuar com o Fundo CotaGo" onPress={onContinue} />
  </>;
}

function ChooseQuantity() {
  const theme = useTheme();
  const { intent, quantity, setQuantity, busy, create } = useWalletData();

  if (intent) {
    // Pedido salvo neste aparelho, mas a resposta da API não chegou: retomamos sem criar outro.
    return <>
      <StatusMessage tone="info">{`Sua compra de ${intent.quantity} ${plural(intent.quantity)} foi guardada. Continue para recuperar a cobrança sem criar outra compra.`}</StatusMessage>
      <Button title="Continuar compra" loadingTitle="Buscando..." loading={busy} onPress={() => void create()} />
    </>;
  }

  return <>
    <Card>
      <Text variant="labelStrong" color="inkMuted">Quantidade de cotas</Text>
      <View style={[styles.stepper, { backgroundColor: theme.surfaceWarm, borderColor: theme.sand }]}>
        <StepperButton icon="minus" label="Diminuir quantidade de cotas" disabled={busy || quantity <= 1} onPress={() => setQuantity((n) => n - 1)} />
        <View style={styles.stepperValue} accessible accessibilityLabel={`${quantity} ${plural(quantity)}`} accessibilityLiveRegion="polite">
          <Text variant="display">{quantity}</Text>
          <Text variant="label" color="inkMuted">{plural(quantity)}</Text>
        </View>
        <StepperButton icon="plus" label="Aumentar quantidade de cotas" disabled={busy || quantity >= MAX_QUANTITY} onPress={() => setQuantity((n) => n + 1)} />
      </View>
      <View style={styles.chips}>
        {QUICK_AMOUNTS.map((value) => {
          const active = quantity === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityLabel={`${value} ${plural(value)}`}
              accessibilityState={{ selected: active, disabled: busy }}
              disabled={busy}
              onPress={() => setQuantity(value)}
              style={({ pressed }) => [styles.chip, { borderColor: active ? theme.ink : theme.sand, backgroundColor: active ? theme.ink : theme.surface }, pressed && styles.pressed]}>
              <Text variant="labelStrong" style={{ color: active ? theme.onInk : theme.ink }}>{value}</Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
    <Text variant="callout" color="inkMuted">Na próxima etapa mostramos o valor por cota e o total, antes de qualquer pagamento.</Text>
    <Button title={`Ver valor de ${quantity} ${plural(quantity)}`} loadingTitle="Calculando o valor..." loading={busy} onPress={() => void create()} />
  </>;
}

function StepperButton({ icon, label, disabled, onPress }: { icon: 'minus' | 'plus'; label: string; disabled: boolean; onPress: () => void }) {
  const theme = useTheme();
  const Icon = icon === 'minus' ? Minus : Plus;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.stepperButton, { backgroundColor: theme.surface, borderColor: theme.ink }, disabled && styles.faded, pressed && styles.pressed]}>
      <Icon size={24} color={theme.ink} strokeWidth={2.25} />
    </Pressable>
  );
}

function SummaryRow({ label, value, first }: { label: string; value: string; first?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.summaryRow, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.sand }]}>
      <Text color="inkMuted" style={styles.grow}>{label}</Text>
      <Text variant="money" style={styles.summaryValue} selectable>{value}</Text>
    </View>
  );
}

function OrderSummary({ order }: { order: InvestmentOrder }) {
  return (
    <View>
      <SummaryRow first label="Fundo" value="Fundo CotaGo" />
      <SummaryRow label="Quantidade" value={`${order.quantity} ${plural(order.quantity)}`} />
      <SummaryRow label="Valor por cota" value={money(order.unitPriceCents)} />
    </View>
  );
}

function Review({ order, onContinue }: { order: InvestmentOrder; onContinue: () => void }) {
  return <>
    <Card>
      <View style={styles.total}>
        <Text variant="labelStrong" color="inkMuted">Valor total</Text>
        <Text variant="display">{money(order.amountCents)}</Text>
      </View>
      <OrderSummary order={order} />
      <View style={styles.badges}>
        <SecurityBadge />
        <Badge tone="accent">Dinheiro fictício</Badge>
      </View>
    </Card>
    <Button title={`Pagar ${money(order.amountCents)} com Pix`} onPress={onContinue} />
  </>;
}

/** Contagem regressiva até o vencimento da cobrança (mm:ss). */
function useCountdown(expiresAt?: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!expiresAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);
  const end = expiresAt ? new Date(expiresAt).getTime() : NaN;
  if (!Number.isFinite(end)) return null;
  const seconds = Math.max(0, Math.floor((end - now) / 1000));
  const hours = Math.floor(seconds / 3600);
  const mm = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return { done: seconds === 0, label: hours > 0 ? `${hours}h${mm}min` : `${mm}:${ss}` };
}

function PixPayment({ order }: { order: InvestmentOrder }) {
  const theme = useTheme();
  const { intent, busy, pay, refresh, startOver } = useWalletData();
  const countdown = useCountdown(order.expiresAt);
  const expired = !!intent?.chargeExpired;
  const processing = order.paymentStatus === 'PROCESSING';
  const expiresAt = dateTime(order.expiresAt);

  return <>
    <Card>
      <View style={styles.row}>
        <View style={styles.grow}>
          <Text variant="labelStrong" color="inkMuted">Valor do Pix</Text>
          <Text variant="amount">{money(order.amountCents)}</Text>
        </View>
        <Badge tone="accent">Pix simulado</Badge>
      </View>

      {!expired && !processing && countdown ? (
        <View style={[styles.timer, { backgroundColor: countdown.done ? theme.negativeSurface : theme.surfaceWarm }]} accessible accessibilityLabel={countdown.done ? 'Prazo da cobrança encerrado' : `Cobrança vence em ${countdown.label}`}>
          <Timer size={22} color={countdown.done ? theme.negative : theme.terracottaDeep} strokeWidth={2} />
          <Text variant="labelStrong" style={{ color: countdown.done ? theme.negative : theme.ink }}>
            {countdown.done ? 'Prazo da cobrança encerrado' : `Vence em ${countdown.label}`}
          </Text>
        </View>
      ) : null}

      {!expired && !processing ? (
        <Button title={`Simular pagamento de ${money(order.amountCents)}`} loadingTitle="Confirmando seu Pix..." loading={busy} onPress={() => void pay()} />
      ) : null}

      <View>
        <SummaryRow first label="Quantidade" value={`${order.quantity} ${plural(order.quantity)}`} />
        {order.txid ? <SummaryRow label="Código da cobrança" value={order.txid} /> : null}
        {expiresAt ? <SummaryRow label="Vencimento" value={expiresAt} /> : null}
      </View>

      {processing ? (
        <View style={styles.inline}><ActivityIndicator color={theme.terracottaStrong} /><Text color="inkMuted" style={styles.grow}>Estamos processando seu pagamento. Você pode acompanhar por aqui.</Text></View>
      ) : expired ? (
        <StatusMessage tone="negative">Esta cobrança venceu e não pode mais ser paga. Você pode iniciar uma nova compra fictícia.</StatusMessage>
      ) : (
        <StatusMessage tone="info">Este é um ambiente de demonstração: não existe QR Code e nenhum dinheiro real é movimentado.</StatusMessage>
      )}
      <SecurityBadge />
    </Card>

    <View style={styles.actions}>
      {expired ? <>
        <Button title="Começar nova compra" disabled={busy} onPress={() => void startOver()} />
        <Button variant="secondary" icon={RefreshCw} title="Consultar status" disabled={busy} onPress={() => void refresh()} />
      </> : processing ? (
        <Button variant="secondary" icon={RefreshCw} title="Consultar status" loadingTitle="Consultando..." loading={busy} onPress={() => void refresh()} />
      ) : <>
        <Button variant="secondary" icon={RefreshCw} title="Consultar status" disabled={busy} onPress={() => void refresh()} />
      </>}
    </View>
  </>;
}

/** Depois do pagamento: emissão das cotas e comprovante. */
function PurchaseResult({ order, onRestart }: { order: InvestmentOrder; onRestart: (step: 'fund' | 'quantity') => void }) {
  const theme = useTheme();
  const router = useRouter();
  const { confirmed, busy, refresh, startOver, message } = useWalletData();
  const [details, setDetails] = useState(false);
  const issuance = order.issuance;

  if (!confirmed) {
    const failed = issuance?.status === 'FAILED';
    return (
      <Screen title={failed ? 'Compra em análise' : 'Pagamento confirmado'} subtitle={failed ? undefined : 'Falta pouco: estamos emitindo suas cotas.'}>
        <Card>
          {failed
            ? <StatusMessage tone="negative">O pagamento fictício foi confirmado, mas a emissão não foi concluída. A operação precisa ser analisada; consulte o status novamente mais tarde.</StatusMessage>
            : <View style={styles.inline}><ActivityIndicator color={theme.terracottaStrong} /><Text color="inkMuted" style={styles.grow}>Pagamento fictício confirmado. Estamos aguardando a confirmação das cotas; sua compra ainda não foi concluída.</Text></View>}
          <OrderSummary order={order} />
        </Card>
        <Button variant="secondary" icon={RefreshCw} title="Consultar status" loadingTitle="Consultando..." loading={busy} onPress={() => void refresh()} />
        {message ? <StatusMessage role="alert">{message}</StatusMessage> : null}
      </Screen>
    );
  }

  return (
    <Screen
      header={
        <View style={styles.success}>
          <View style={[styles.successIcon, { backgroundColor: theme.positive }]}><CircleCheckBig size={40} color="#FFFFFF" strokeWidth={2} /></View>
          <Text variant="title" align="center" accessibilityRole="header">Pronto! Você comprou {order.quantity} {plural(order.quantity)} do Fundo CotaGo</Text>
          <Text variant="callout" color="inkMuted" align="center">Suas cotas já estão disponíveis na carteira.</Text>
        </View>
      }>
      <Card>
        <Text variant="section" accessibilityRole="header">Comprovante</Text>
        <View style={styles.total}>
          <Text variant="labelStrong" color="inkMuted">Valor pago</Text>
          <Text variant="amount">{money(order.amountCents)}</Text>
        </View>
        <OrderSummary order={order} />
        <Badge tone="positive" icon={Check}>Compra concluída</Badge>
        <Button variant="link" size="compact" title={details ? 'Ocultar detalhes técnicos' : 'Ver detalhes técnicos'} style={styles.linkButton} onPress={() => setDetails(!details)} />
        {details ? (
          <View style={[styles.details, { backgroundColor: theme.surfaceWarm }]}>
            <Text variant="caption" selectable>Pagamento de teste: {order.txid}</Text>
            <Text variant="caption" selectable accessibilityLabel={`Transação ${issuance?.transactionHash ?? ''}`}>Rede Base Sepolia · Transação {shorten(issuance?.transactionHash ?? '')}</Text>
          </View>
        ) : null}
      </Card>
      <View style={styles.actions}>
        <Button title="Voltar ao início" disabled={busy} onPress={() => { onRestart('fund'); void startOver().then(() => router.navigate('/')); }} />
        <Button variant="secondary" title="Fazer nova compra" disabled={busy} onPress={() => { onRestart('quantity'); void startOver(); }} />
      </View>
      {message ? <StatusMessage role="alert">{message}</StatusMessage> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 10 },
  progress: { flexDirection: 'row', gap: 6, marginTop: 6 },
  progressSegment: { flex: 1, height: 6, borderRadius: Radius.pill },
  centered: { alignItems: 'center', paddingVertical: 32 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  grow: { flex: 1, flexShrink: 1, gap: 4 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  selected: { borderWidth: 2 },
  check: { width: 32, height: 32, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    borderWidth: 1.5,
  },
  stepperButton: { width: HitTarget.large, height: HitTarget.large, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill, borderWidth: 1.5 },
  stepperValue: { alignItems: 'center' },
  chips: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  chip: { flexGrow: 1, minWidth: 64, minHeight: HitTarget.minimum, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill, borderWidth: 1.5 },
  faded: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
  total: { gap: 2 },
  summaryRow: { flexDirection: 'row', alignItems: 'baseline', gap: 12, paddingVertical: 12 },
  summaryValue: { flexShrink: 1, textAlign: 'right' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: Radius.field },
  actions: { gap: 12 },
  success: { alignItems: 'center', gap: 12, paddingTop: Spacing.three },
  successIcon: { width: 80, height: 80, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  linkButton: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  details: { gap: 6, padding: 14, borderRadius: Radius.field },
});
