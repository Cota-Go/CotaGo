import { usePrivy } from '@privy-io/expo';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { plural } from '@/components/wallet/format';
import { MaxContentWidth, ScreenPadding } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getInvestmentCatalog, type CatalogInvestment } from '@/services/investment-catalog';
import { useWalletData } from '@/state/wallet-data';

/** Valores em centavos inteiros, sem arredondar quantidades grandes de cotas. */
function positionValue(quantity: string, unitPriceCents: number): string {
  const cents = BigInt(quantity) * BigInt(unitPriceCents);
  const integer = (cents / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `R$ ${integer},${(cents % 100n).toString().padStart(2, '0')}`;
}

export function PositionCarousel() {
  const { width } = useWindowDimensions();
  const theme = useTheme();
  const { getAccessToken } = usePrivy();
  const { positions, positionsLoading, positionsError, updatePositions } = useWalletData();
  const [catalog, setCatalog] = useState<CatalogInvestment[] | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(false);
  const viewportWidth = Math.max(1, Math.min(width - 2 * ScreenPadding, MaxContentWidth));
  // Deixe uma parte do próximo cartão visível quando houver mais de um.
  const cardWidth = positions && positions.length > 1 ? Math.max(1, viewportWidth - 44) : viewportWidth;

  const updateCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(false);
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Sessão indisponível');
      setCatalog(await getInvestmentCatalog(token));
    } catch {
      setCatalog(null);
      setCatalogError(true);
    } finally {
      setCatalogLoading(false);
    }
  }, [getAccessToken]);

  useEffect(() => {
    const timer = setTimeout(() => { void updateCatalog(); }, 0);
    return () => clearTimeout(timer);
  }, [updateCatalog]);

  if (!positions && positionsLoading) return <Card><ActivityIndicator color={theme.terracottaStrong} /><Text color="inkMuted">Consultando suas cotas...</Text></Card>;
  if (!positions) return <Card><Text accessibilityRole="alert">Não foi possível consultar suas cotas.</Text><Button variant="secondary" title="Tentar novamente" onPress={() => void updatePositions()} /></Card>;
  if (positions.length === 0) return <Card><Text color="inkMuted">Você ainda não tem investimentos disponíveis na carteira.</Text><Button variant="secondary" title="Atualizar cotas" onPress={() => void updatePositions()} /></Card>;

  return <View style={styles.container}>
    {positions.length > 1 ? <Text variant="caption">Deslize para ver seus investimentos</Text> : null}
    <ScrollView horizontal showsHorizontalScrollIndicator={positions.length > 1} snapToInterval={cardWidth + 12} decelerationRate="fast">
      <View style={styles.cards}>
        {positions.map(position => {
          const investment = catalog?.find(item => item.id === position.investmentId);
          const value = investment ? positionValue(position.quantity, investment.unitPriceCents) : null;
          return <Card key={position.investmentId} style={{ width: cardWidth }}>
            <View style={styles.heading}><Text variant="labelStrong" color="inkMuted" style={styles.name}>{position.name}</Text><Badge tone="accent">Simulação</Badge></View>
            <View style={styles.balance} accessible accessibilityLabel={`${position.quantity} ${plural(position.quantity)}`}>
              <Text variant="display">{position.quantity}</Text><Text variant="section" color="inkMuted">{plural(position.quantity)}</Text>
            </View>
            {value ? <Text variant="bodyStrong">Valor estimado: {value}</Text> : <Text color="inkMuted">{catalogLoading ? 'Consultando valor...' : 'Valor indisponível no momento.'}</Text>}
            {value ? <Text variant="caption">Calculado pelo valor atual da cota no catálogo.</Text> : null}
          </Card>;
        })}
      </View>
    </ScrollView>
    {positionsError ? <Text accessibilityRole="alert" color="negative">Não foi possível atualizar as cotas. Os dados exibidos são da última consulta.</Text> : null}
    {catalogError ? <Text accessibilityRole="alert" color="negative">Não foi possível atualizar os valores das cotas.</Text> : null}
    <Button variant="secondary" size="compact" title="Atualizar investimentos" disabled={positionsLoading || catalogLoading} onPress={() => { void updatePositions(); void updateCatalog(); }} />
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  cards: { flexDirection: 'row', gap: 12, paddingBottom: 8 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  name: { flexShrink: 1 },
  balance: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
});
