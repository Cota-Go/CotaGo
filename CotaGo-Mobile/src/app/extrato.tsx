import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { TransactionList } from '@/components/wallet/parts';
import { useWalletData } from '@/state/wallet-data';

/** Extrato: histórico de compras paginado pela API (20 por página). */
export default function StatementScreen() {
  const { historyCursor, historyLoading, updateHistory } = useWalletData();
  return (
    <Screen title="Extrato" subtitle="Todas as suas compras de cotas.">
      <TransactionList />
      <View style={styles.actions}>
        {historyCursor ? <Button title="Ver compras anteriores" disabled={historyLoading} onPress={() => void updateHistory(historyCursor)} /> : null}
        <Button variant="secondary" title="Atualizar extrato" loadingTitle="Atualizando..." loading={historyLoading} onPress={() => void updateHistory()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 12 },
});
