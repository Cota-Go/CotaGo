import { usePrivy } from '@privy-io/expo';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Svg, { Line, Polyline } from 'react-native-svg';

import { Button } from '@/components/ui/button';
import { Badge, Card, StatusMessage } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { money } from '@/components/wallet/format';
import { getInvestmentCatalog, type CatalogInvestment } from '@/services/investment-catalog';

const risk = { LOW: 'Baixo', MODERATE: 'Moderado', HIGH: 'Alto' } as const;

function graphPoints(values: number[], min: number, range: number) {
  return values.map((value, index) => `${index * 240 / (values.length - 1)},${55 - (value - min) * 45 / range}`).join(' ');
}

export function InvestmentCatalog({ onContinue }: { onContinue: (id: string) => void }) {
  const { getAccessToken } = usePrivy();
  const [items, setItems] = useState<CatalogInvestment[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError(false);
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Sessão indisponível');
      setItems(await getInvestmentCatalog(token));
    } catch { setError(true); }
    finally { setLoading(false); }
  }, [getAccessToken]);
  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(timer);
  }, [load]);
  const allValues = items?.flatMap(item => item.history.values) ?? [];
  const chartMin = allValues.length ? Math.min(...allValues) : 0;
  const chartRange = allValues.length ? Math.max(1, Math.max(...allValues) - chartMin) : 1;

  return <>
    <Text color="inkMuted">Conheça as opções. Valores, risco e gráficos são apenas exemplos da demonstração.</Text>
    {loading ? <ActivityIndicator /> : null}
    {error ? <><StatusMessage role="alert">Não foi possível atualizar os investimentos. Tente novamente.</StatusMessage><Button title="Tentar novamente" variant="secondary" onPress={() => void load()} /></> : null}
    {!loading && !error && items?.length === 0 ? <StatusMessage>Nenhum investimento disponível no momento.</StatusMessage> : null}
    {items?.map((item) => <Card key={item.id}>
      <Text variant="section">{item.name}</Text>
      <Text color="inkMuted">{item.description}</Text>
      <Text variant="bodyStrong">{money(item.unitPriceCents)} por cota</Text>
      <Text color="inkMuted">Risco ilustrativo: {risk[item.riskLevel]}</Text>
      <View accessible accessibilityLabel={`Gráfico ilustrativo do investimento ${item.name}. Não representa histórico real.`}>
        <Svg width="100%" height={72} viewBox="0 0 240 65" preserveAspectRatio="none">
          <Line x1="0" y1="60" x2="240" y2="60" stroke="#d9e3f0" strokeWidth="1" />
          <Polyline points={graphPoints(item.history.values, chartMin, chartRange)} fill="none" stroke="#9b563b" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        </Svg>
      </View>
      <Text variant="caption" color="inkMuted">Histórico ilustrativo; não indica resultados futuros.</Text>
      {item.availableForPurchase
        ? <Button title="Escolher este investimento" onPress={() => onContinue(item.id)} />
        : <Badge tone="info">Ainda não disponível para compra</Badge>}
    </Card>)}
  </>;
}
