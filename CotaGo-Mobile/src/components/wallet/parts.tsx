import { usePrivy } from '@privy-io/expo';
import { ArrowDownLeft, Clock, RefreshCw, UserRound } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Badge, Card, IconTile } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { dateTime, money, plural } from '@/components/wallet/format';
import { HitTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { PaymentHistoryItem } from '@/services/investment-orders';
import { useWalletData } from '@/state/wallet-data';

/**
 * Cartão de saldo (ProductCard). O saldo é a quantidade de cotas devolvida pela API;
 * não há valor em reais da carteira, então não inventamos um.
 */
export function BalanceCard() {
  const theme = useTheme();
  const { shareBalance, balanceLoading, balanceError, updateBalance } = useWalletData();
  return (
    <Card>
      <View style={styles.between}>
        <Text variant="labelStrong" color="inkMuted" accessibilityRole="header">Cotas do Fundo CotaGo</Text>
        <Badge tone="accent">Simulação</Badge>
      </View>
      {shareBalance !== null ? (
        <View style={styles.balance} accessible accessibilityLabel={`${shareBalance} ${plural(shareBalance)}`}>
          <Text variant="display">{shareBalance}</Text>
          <Text variant="section" color="inkMuted">{plural(shareBalance)}</Text>
        </View>
      ) : null}
      {balanceLoading && shareBalance === null ? (
        <View style={styles.inline}><ActivityIndicator color={theme.terracottaStrong} /><Text color="inkMuted">Consultando suas cotas...</Text></View>
      ) : null}
      {balanceError ? (
        <Text variant="callout" accessibilityRole="alert" style={{ color: theme.negative }}>
          {shareBalance === null ? 'Não foi possível consultar suas cotas.' : 'Não foi possível atualizar. O saldo exibido é da última consulta.'}
        </Text>
      ) : null}
      <View style={[styles.between, styles.footer, { borderTopColor: theme.sand }]}>
        <Text variant="caption" style={styles.shrink}>Fundo CotaGo · dinheiro fictício</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Atualizar cotas"
          accessibilityState={{ disabled: balanceLoading, busy: balanceLoading }}
          disabled={balanceLoading}
          onPress={() => void updateBalance()}
          hitSlop={4}
          style={({ pressed }) => [styles.refresh, (pressed || balanceLoading) && styles.pressed]}>
          {balanceLoading ? <ActivityIndicator size="small" color={theme.terracottaStrong} /> : <RefreshCw size={18} color={theme.terracottaStrong} strokeWidth={2} />}
          <Text variant="labelStrong" style={{ color: theme.terracottaStrong }}>Atualizar</Text>
        </Pressable>
      </View>
    </Card>
  );
}

function HistoryBadge({ item }: { item: PaymentHistoryItem }) {
  if (item.paymentStatus === 'CONFIRMED') {
    if (item.issuanceStatus === 'CONFIRMED') return <Badge tone="positive">Compra concluída</Badge>;
    if (item.issuanceStatus === 'FAILED') return <Badge tone="negative">Compra em análise</Badge>;
    return <Badge tone="info">Preparando suas cotas</Badge>;
  }
  if (item.paymentStatus === 'PROCESSING') return <Badge tone="info">Pagamento em processamento</Badge>;
  return <Badge tone="neutral">Aguardando pagamento</Badge>;
}

/** Linha de movimentação (TransactionItem): ícone, descrição, data, situação e valor. */
export function TransactionItem({ item, first }: { item: PaymentHistoryItem; first?: boolean }) {
  const theme = useTheme();
  const done = item.paymentStatus === 'CONFIRMED' && item.issuanceStatus === 'CONFIRMED';
  return (
    <View style={[styles.transaction, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.sand }]}>
      <IconTile icon={done ? ArrowDownLeft : Clock} dark={done} />
      <View style={styles.transactionText}>
        <View style={styles.transactionTop}>
          <Text variant="bodyStrong" style={styles.shrink}>{item.quantity} {plural(item.quantity)}</Text>
          <Text variant="money" style={styles.amount}>{money(item.amountCents)}</Text>
        </View>
        <Text variant="caption">{item.investmentName ?? 'Fundo CotaGo'} · {dateTime(item.createdAt) ?? 'data indisponível'}</Text>
        <HistoryBadge item={item} />
      </View>
    </View>
  );
}

/** Lista de movimentações com estados de carregamento, erro e vazio. */
export function TransactionList({ limit }: { limit?: number }) {
  const theme = useTheme();
  const { history, historyLoading, historyError } = useWalletData();
  const items = history && limit ? history.slice(0, limit) : history;
  return (
    <Card>
      {historyLoading && history === null ? (
        <View style={styles.inline}><ActivityIndicator color={theme.terracottaStrong} /><Text color="inkMuted">Carregando movimentações...</Text></View>
      ) : null}
      {historyError ? <Text variant="callout" accessibilityRole="alert" style={{ color: theme.negative }}>Não foi possível atualizar o histórico.</Text> : null}
      {items !== null && items.length === 0 ? <Text color="inkMuted">Você ainda não tem compras por aqui.</Text> : null}
      {items && items.length > 0 ? <View>{items.map((item, index) => <TransactionItem key={item.id} item={item} first={index === 0} />)}</View> : null}
    </Card>
  );
}

/** Avatar com a inicial do e-mail da conta (ou ícone de pessoa). */
export function Avatar({ size = 48 }: { size?: number }) {
  const theme = useTheme();
  const initial = useAccountEmail()?.charAt(0).toUpperCase();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.avatar, { width: size, height: size, backgroundColor: theme.surface, borderColor: theme.terracotta }]}>
      {initial ? <Text variant="section" style={{ color: theme.terracottaDeep }}>{initial}</Text> : <UserRound size={size / 2} color={theme.terracottaDeep} strokeWidth={2} />}
    </View>
  );
}

/** E-mail vinculado à conta Privy, se houver. */
export function useAccountEmail(): string | null {
  const { user } = usePrivy();
  const account = user?.linked_accounts.find((item) => item.type === 'email') as { address?: unknown } | undefined;
  return typeof account?.address === 'string' ? account.address : null;
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  balance: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  footer: { paddingTop: Spacing.three, borderTopWidth: StyleSheet.hairlineWidth },
  refresh: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: HitTarget.minimum, paddingLeft: 8 },
  pressed: { opacity: 0.6 },
  shrink: { flexShrink: 1 },
  transaction: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingVertical: 14 },
  transactionText: { flex: 1, gap: 6 },
  transactionTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  amount: { textAlign: 'right' },
  avatar: { alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill, borderWidth: 2 },
});
