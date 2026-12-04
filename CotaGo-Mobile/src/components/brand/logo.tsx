import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Text } from '@/components/ui/text';
import { FontFamily } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Símbolo CotaGo (DESIGN.md): gráfico subindo que forma um cifrão em ângulos retos. */
export function LogoMark({ size = 40 }: { size?: number }) {
  const theme = useTheme();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Path d="M26 90 H80 V61 H40 V33 H70 L88 15" fill="none" stroke={theme.ink} strokeWidth={11} strokeLinejoin="round" strokeLinecap="round" />
        <Path d="M72 15 H88 V31" fill="none" stroke={theme.ink} strokeWidth={11} strokeLinejoin="round" strokeLinecap="round" />
        <Path d="M55 8 V19" fill="none" stroke={theme.terracottaStrong} strokeWidth={11} strokeLinecap="round" />
        <Path d="M55 104 V112" fill="none" stroke={theme.terracottaStrong} strokeWidth={11} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

/** Símbolo + wordmark: "Cota" em Exo 2 800 (--ink) e "go" em Exo 2 300 (--terracotta-strong). */
export function Logo({ size = 36 }: { size?: number }) {
  const theme = useTheme();
  const fontSize = size * 0.78;
  return (
    <View style={styles.row} accessible accessibilityRole="image" accessibilityLabel="CotaGo">
      <LogoMark size={size} />
      <Text variant="title" style={{ fontSize, lineHeight: fontSize * 1.2 }}>
        Cota<Text variant="title" style={{ fontFamily: FontFamily.displayLight, fontSize, lineHeight: fontSize * 1.2, color: theme.terracottaStrong }}>go</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
