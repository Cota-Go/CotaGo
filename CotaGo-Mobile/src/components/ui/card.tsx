import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { Text } from '@/components/ui/text';
import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Cartão da camada de conteúdo (lista agrupada "inset" do iOS).
 * Pela HIG, o conteúdo usa superfícies sólidas; o Liquid Glass fica só nos controles flutuantes.
 */
export function Card({ style, ...rest }: ViewProps) {
  const theme = useTheme();
  return (
    <View
      style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.separator }, style]}
      {...rest}
    />
  );
}

type CardHeaderProps = {
  title: string;
  description?: ReactNode;
  symbol?: SymbolViewProps['name'];
};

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

export function IconTile({ symbol, size = 44 }: { symbol: SymbolViewProps['name']; size?: number }) {
  const theme = useTheme();
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.iconTile, { width: size, height: size, backgroundColor: theme.accentSurface }]}>
      <SymbolView name={symbol} size={size * 0.5} tintColor={theme.tint} weight="medium" />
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
    borderWidth: StyleSheet.hairlineWidth,
  },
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
