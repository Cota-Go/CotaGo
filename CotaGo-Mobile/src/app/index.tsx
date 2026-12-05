import { useRouter } from 'expo-router';
import { ArrowRight, Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { LogoMark } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { SectionHeader, StatusMessage } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { greeting, plural } from '@/components/wallet/format';
import { Avatar, TransactionList } from '@/components/wallet/parts';
import { PositionCarousel } from '@/components/wallet/position-carousel';
import { useWalletData } from '@/state/wallet-data';

/** Início: saudação, saldo de cotas, atalho para investir e últimas movimentações. */
export default function HomeScreen() {
  const router = useRouter();
  const { intent, confirmed } = useWalletData();
  const inProgress = !!intent && !confirmed && !intent.chargeExpired;

  return (
    <Screen
      header={
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <LogoMark size={36} />
            <Avatar />
          </View>
          <View style={styles.greeting}>
            <Text variant="title" accessibilityRole="header">Olá! {greeting()}.</Text>
            <Text variant="callout" color="inkMuted">Acompanhe seus investimentos.</Text>
          </View>
        </View>
      }>
      <View style={styles.block}>
        <PositionCarousel />
        {inProgress ? (
          <StatusMessage
            tone="info"
            action={<Button variant="link" size="compact" icon={ArrowRight} title="Acompanhar compra" style={styles.linkButton} onPress={() => router.navigate('/investir')} />}>
            {`Você tem uma compra de ${intent.quantity} ${plural(intent.quantity)} em andamento.`}
          </StatusMessage>
        ) : (
          <Button icon={Plus} title="Investir" onPress={() => router.navigate('/investir')} />
        )}
      </View>

      <View style={styles.block}>
        <SectionHeader title="Últimas movimentações" action="Ver tudo" onAction={() => router.navigate('/extrato')} />
        <TransactionList limit={3} />
      </View>

      <Text variant="caption" align="center" style={styles.footnote}>Ambiente de demonstração: pagamentos e investimentos são simulados.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 24 },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  greeting: { gap: 6 },
  block: { gap: 16 },
  linkButton: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  footnote: { marginTop: 'auto' },
});
