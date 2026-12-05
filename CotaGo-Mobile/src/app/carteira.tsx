import { useRouter } from 'expo-router';
import { ArrowRight, Landmark } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Badge, Card, IconTile, SectionHeader } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { money, plural } from '@/components/wallet/format';
import { BalanceCard } from '@/components/wallet/parts';
import { useWalletData } from '@/state/wallet-data';

/** Carteira: cotas que a pessoa tem e o fundo disponível para investir. */
export default function WalletScreen() {
  const router = useRouter();
  const { intent, confirmed, positions, positionsLoading, positionsError, updatePositions } = useWalletData();
  const order = intent?.order;
  const inProgress = !!intent && !confirmed && !intent.chargeExpired;

  return (
    <Screen title="Carteira" subtitle="Suas cotas e o fundo disponível.">
      <BalanceCard />

      <View style={styles.block}>
        <SectionHeader title="Cotas por investimento" />
        <Card>
          {positionsLoading ? <Text color="inkMuted">Consultando suas cotas...</Text> : null}
          {positionsError ? <Text color="inkMuted">Não foi possível atualizar as cotas por investimento.</Text> : null}
          {positions?.length === 0 ? <Text color="inkMuted">Nenhum investimento configurado.</Text> : null}
          {positions?.map(position => <View key={position.investmentId} style={styles.shrink}>
            <Text variant="bodyStrong">{position.name}</Text>
            <Text color="inkMuted">{position.quantity} {position.quantity === '1' ? 'cota' : 'cotas'}</Text>
          </View>)}
          <Button variant="secondary" size="compact" title="Atualizar cotas" disabled={positionsLoading} onPress={() => void updatePositions()} />
        </Card>
      </View>

      {inProgress ? (
        <View style={styles.block}>
          <SectionHeader title="Compra em andamento" />
          <Card>
            <View style={styles.shrink}>
              <Text variant="bodyStrong">{intent.quantity} {plural(intent.quantity)} de {order?.investmentName ?? (intent.investmentId && intent.investmentId !== 'cotago-legacy' ? 'investimento selecionado' : 'Fundo CotaGo')}</Text>
              {order ? <Text variant="money" color="inkMuted">{money(order.amountCents)}</Text> : null}
              <Badge tone="info">{order?.paymentStatus === 'PROCESSING' || order?.status === 'PAYMENT_CONFIRMED' ? 'Em processamento' : 'Aguardando pagamento'}</Badge>
            </View>
            <Button variant="secondary" size="compact" icon={ArrowRight} title="Acompanhar compra" onPress={() => router.navigate('/investir')} />
          </Card>
        </View>
      ) : null}

      <View style={styles.block}>
        <SectionHeader title="Investimento disponível" />
        <Card>
          <View style={styles.row}>
            <IconTile icon={Landmark} dark />
            <View style={styles.shrink}>
              <Text variant="section">Fundo CotaGo</Text>
              <Text variant="callout" color="inkMuted">O valor por cota é mostrado antes de você confirmar a compra.</Text>
            </View>
          </View>
          <Badge tone="accent">Simulação • dinheiro fictício</Badge>
          {!inProgress ? <Button size="compact" title="Investir neste fundo" onPress={() => router.navigate('/investir')} /> : null}
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  shrink: { flex: 1, gap: 4 },
});
