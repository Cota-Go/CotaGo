import { Info, Lock, type LucideIcon, CircleAlert, CircleCheck } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewProps } from 'react-native';

import { Text } from '@/components/ui/text';
import { HitTarget, Radius, Shadows, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Cartão branco, cantos de 24, sombra quente e suave. warm: cartão secundário (--surface-warm). */
export function Card({ style, warm, ...rest }: ViewProps & { warm?: boolean }) {
  const theme = useTheme();
  return <View style={[styles.card, { backgroundColor: warm ? theme.surfaceWarm : theme.surface }, !warm && styles.shadow, style]} {...rest} />;
}

/** Tile de ícone 44 px, cantos de 14. dark: fundo --ink; padrão: fundo --terracotta. Ícone creme. */
export function IconTile({ icon: Icon, dark = false, size = 44 }: { icon: LucideIcon; dark?: boolean; size?: number }) {
  const theme = useTheme();
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.tile, { width: size, height: size, backgroundColor: dark ? theme.ink : theme.terracotta }]}>
      <Icon size={22} color={dark ? theme.onInk : theme.ink} strokeWidth={2} />
    </View>
  );
}

/** Título de seção (Exo 2, 20) + ação opcional à direita, sempre com texto. */
export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const theme = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text variant="section" accessibilityRole="header" style={styles.shrink}>{title}</Text>
      {action && onAction ? (
        <Pressable accessibilityRole="link" onPress={onAction} hitSlop={8} style={({ pressed }) => [styles.sectionAction, pressed && { opacity: 0.6 }]}>
          <Text variant="labelStrong" style={{ color: theme.terracottaStrong }}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

type BadgeTone = 'positive' | 'negative' | 'info' | 'neutral' | 'accent';

/** Selo em pílula. A informação nunca vem só da cor: o texto diz o estado. */
export function Badge({ children, tone = 'neutral', icon: Icon }: { children: string; tone?: BadgeTone; icon?: LucideIcon }) {
  const theme = useTheme();
  const [fg, bg] = {
    positive: [theme.positive, theme.positiveSurface],
    negative: [theme.negative, theme.negativeSurface],
    info: [theme.info, theme.infoSurface],
    neutral: [theme.inkMuted, theme.surfaceWarm],
    accent: [theme.terracottaDeep, theme.sand],
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {Icon ? <Icon size={16} color={fg} strokeWidth={2} /> : null}
      <Text variant="caption" style={{ color: fg }}>{children}</Text>
    </View>
  );
}

/** Selo de segurança do fluxo de pagamento. */
export function SecurityBadge({ children = 'Pagamento protegido' }: { children?: string }) {
  return <Badge tone="info" icon={Lock}>{children}</Badge>;
}

/** Mensagem de estado com ícone + texto. */
export function StatusMessage({ tone = 'neutral', children, role = 'text', action }: { tone?: 'positive' | 'negative' | 'info' | 'neutral'; children: ReactNode; role?: 'alert' | 'text'; action?: ReactNode }) {
  const theme = useTheme();
  const [fg, bg, Icon] = {
    positive: [theme.positive, theme.positiveSurface, CircleCheck],
    negative: [theme.negative, theme.negativeSurface, CircleAlert],
    info: [theme.info, theme.infoSurface, Info],
    neutral: [theme.ink, theme.surfaceWarm, Info],
  }[tone] as [string, string, LucideIcon];
  return (
    <View accessibilityRole={role} style={[styles.status, { backgroundColor: bg }]}>
      <Icon size={22} color={fg} strokeWidth={2} />
      <View style={styles.statusBody}>
        <Text variant="callout" style={{ color: fg }}>{children}</Text>
        {action}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.three, padding: 22, borderRadius: Radius.card, borderCurve: 'continuous' },
  shadow: { boxShadow: Shadows.card },
  tile: { alignItems: 'center', justifyContent: 'center', borderRadius: Radius.tile, borderCurve: 'continuous' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sectionAction: { minHeight: HitTarget.minimum, justifyContent: 'center', paddingHorizontal: 4 },
  shrink: { flexShrink: 1 },
  badge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.pill },
  status: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16, borderRadius: Radius.field },
  statusBody: { flex: 1, gap: 8 },
});
