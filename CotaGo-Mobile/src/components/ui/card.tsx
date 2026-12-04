import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { gradient } from '@/components/ui/gradient';
import { Text } from '@/components/ui/text';
import { Radius, Shadows, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Cartão da camada de conteúdo (lista agrupada "inset" do iOS).
 * Pela HIG, o conteúdo usa superfícies sólidas; o Liquid Glass fica só nos controles flutuantes.
 */
export function Card({ style, ...rest }: ViewProps) {
  const theme = useTheme();
  return (
    <View
      style={[styles.card, { backgroundColor: theme.surface }, style]}
      {...rest}
    />
  );
}

type CardHeaderProps = {
  title: string;
  description?: ReactNode;
  symbol?: SymbolViewProps['name'];
};

/**
 * Cartão escuro de destaque, no estilo do Apple Card: gradiente grafite → café com brilho bronze.
 * Use no máximo um por tela, para o número mais importante (saldo, boas-vindas).
 */
export function FeatureCard({ style, children, ...rest }: ViewProps) {
  const theme = useTheme();
  return (
    <View style={[styles.card, styles.feature, gradient(theme.featureBackground, '#1F1B17'), style]} {...rest}>
      <View pointerEvents="none" style={[styles.ring, styles.ringLarge, { borderColor: theme.featureChip }]} />
      <View pointerEvents="none" style={[styles.ring, styles.ringSmall, { borderColor: theme.featureChip }]} />
      {children}
    </View>
  );
}

type ChipProps = { children: string; symbol?: SymbolViewProps['name']; tone?: 'accent' | 'success' | 'warning' | 'danger' | 'feature' };

/** Selo curto (até 3 palavras) com ícone opcional. */
export function Chip({ children, symbol, tone = 'accent' }: ChipProps) {
  const theme = useTheme();
  const [fg, bg] = {
    accent: [theme.tint, theme.accentSurface],
    success: [theme.success, theme.successSurface],
    warning: [theme.warning, theme.warningSurface],
    danger: [theme.danger, theme.dangerSurface],
    feature: [theme.featureAccent, theme.featureChip],
  }[tone];
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      {symbol ? <SymbolView name={symbol} size={12} tintColor={fg} weight="semibold" /> : null}
      <Text variant="caption" emphasized style={[styles.chipText, { color: fg }]}>{children.toUpperCase()}</Text>
    </View>
  );
}

/** Cabeçalho do cartão: ícone SF Symbol em quadrado arredondado bronze + título + descrição. */
export function CardHeader({ title, description, symbol }: CardHeaderProps) {
  return (
    <View style={styles.header}>
      {symbol ? <IconTile symbol={symbol} /> : null}
      <Text variant="title3" accessibilityRole="header">{title}</Text>
      {description ? <Text color="textSecondary">{description}</Text> : null}
    </View>
  );
}

export function IconTile({ symbol, size = 40 }: { symbol: SymbolViewProps['name']; size?: number }) {
  const theme = useTheme();
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.iconTile, { width: size, height: size }, gradient(theme.accentGradient, theme.tint)]}>
      <SymbolView name={symbol} size={size * 0.5} tintColor="#FFFFFF" weight="semibold" />
    </View>
  );
}

/** Cabeçalho de seção em caixa alta discreta, como nas listas agrupadas do Ajustes. */
export function SectionHeader({ children }: { children: string }) {
  return (
    <Text variant="footnote" style={styles.sectionHeader} accessibilityRole="header">
      {children.toUpperCase()}
    </Text>
  );
}

type StatusPillProps = {
  tone?: 'success' | 'danger' | 'neutral';
  symbol?: SymbolViewProps['name'];
  children: string;
  role?: 'alert' | 'text';
};

const toneColors: Record<NonNullable<StatusPillProps['tone']>, [ThemeColor, ThemeColor]> = {
  success: ['success', 'successSurface'],
  danger: ['danger', 'dangerSurface'],
  neutral: ['text', 'backgroundElement'],
};

/** Mensagem de estado sempre com ícone + texto (não só cor), como pede o guia da marca. */
export function StatusMessage({ tone = 'neutral', symbol, children, role = 'text' }: StatusPillProps) {
  const theme = useTheme();
  const [fg, bg] = toneColors[tone];
  const icon = symbol ?? (tone === 'success'
    ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
    : tone === 'danger'
      ? { ios: 'exclamationmark.circle.fill', android: 'error', web: 'error' }
      : { ios: 'info.circle.fill', android: 'info', web: 'info' });
  return (
    <View accessibilityRole={role} style={[styles.status, { backgroundColor: theme[bg] }]}>
      <SymbolView name={icon as SymbolViewProps['name']} size={20} tintColor={theme[fg]} />
      <Text variant="callout" style={[styles.statusText, { color: theme[fg] }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
    padding: 20,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    boxShadow: Shadows.card,
  },
  feature: { overflow: 'hidden', padding: 24, boxShadow: Shadows.feature },
  ring: { position: 'absolute', borderWidth: 1, borderRadius: Radius.capsule },
  ringLarge: { width: 320, height: 320, top: -170, right: -120 },
  ringSmall: { width: 200, height: 200, top: -110, right: -60 },
  chip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radius.capsule },
  chipText: { letterSpacing: 0.8, fontSize: 11, lineHeight: 14 },
  header: { gap: 10 },
  iconTile: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.icon,
    borderCurve: 'continuous',
    marginBottom: 4,
  },
  sectionHeader: { paddingHorizontal: 20, marginBottom: -8 },
  status: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: Radius.field,
    borderCurve: 'continuous',
  },
  statusText: { flex: 1 },
});
