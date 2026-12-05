import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, type PressableProps, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/text';
import { HitTarget, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  /** Texto explícito da ação ("Investir R$ 500 via Pix", não "Continuar"). */
  title: string;
  /**
   * primary: fundo --ink, texto creme. Uma por tela.
   * secondary: borda --ink de 1,5 px, fundo transparente.
   * tertiary: fundo --terracotta, texto --ink.
   * link: só texto em --terracotta-strong, para ações de menor peso.
   * danger: só texto em --negative (sair, cancelar).
   */
  variant?: 'primary' | 'secondary' | 'tertiary' | 'link' | 'danger';
  icon?: LucideIcon;
  loading?: boolean;
  /** Texto durante o carregamento ("Confirmando seu Pix…"). */
  loadingTitle?: string;
  /** compact: 48 px, para ações dentro de cartões. */
  size?: 'large' | 'compact';
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, variant = 'primary', icon: Icon, loading = false, loadingTitle, size = 'large', disabled, style, accessibilityState, ...rest }: ButtonProps) {
  const theme = useTheme();
  const inactive = !!disabled || loading;
  const look = {
    primary: { bg: theme.ink, fg: theme.onInk, border: theme.ink, pressed: theme.terracottaDeep },
    secondary: { bg: 'transparent', fg: theme.ink, border: theme.ink, pressed: theme.surfaceWarm },
    tertiary: { bg: theme.terracotta, fg: theme.ink, border: theme.terracotta, pressed: theme.sand },
    link: { bg: 'transparent', fg: theme.terracottaStrong, border: 'transparent', pressed: theme.surfaceWarm },
    danger: { bg: 'transparent', fg: theme.negative, border: 'transparent', pressed: theme.negativeSurface },
  }[variant];
  const label = loading && loadingTitle ? loadingTitle : title;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ ...accessibilityState, disabled: inactive, busy: loading }}
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        { minHeight: size === 'large' ? HitTarget.large : HitTarget.minimum, backgroundColor: pressed ? look.pressed : look.bg, borderColor: look.border },
        variant === 'secondary' && styles.outlined,
        disabled && !loading && styles.disabled,
        style,
      ]}
      {...rest}>
      {loading ? <ActivityIndicator color={look.fg} /> : Icon ? <Icon size={22} color={look.fg} strokeWidth={2} /> : null}
      <Text variant="button" style={[styles.label, { color: look.fg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: Radius.pill,
    borderWidth: 0,
  },
  outlined: { borderWidth: 1.5 },
  disabled: { opacity: 0.4 },
  label: { textAlign: 'center', flexShrink: 1 },
});
