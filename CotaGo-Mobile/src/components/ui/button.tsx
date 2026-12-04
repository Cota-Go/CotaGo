import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Pressable, type PressableProps, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Glass } from '@/components/ui/glass';
import { Text } from '@/components/ui/text';
import { HitTarget, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
  /**
   * primary: a ação mais provável da tela (no máximo uma ou duas por tela, HIG).
   * secondary: alternativa ao lado da principal.
   * plain: ação de menor peso, só texto na cor de destaque.
   * destructive: sair, remover; nunca recebe o papel de principal.
   */
  variant?: 'primary' | 'secondary' | 'plain' | 'destructive';
  /** glass: usar quando o botão flutua sobre o conteúdo (barra de ações). */
  material?: 'solid' | 'glass';
  size?: 'large' | 'regular';
  symbol?: SymbolViewProps['name'];
  loading?: boolean;
  /** Rótulo durante o carregamento, por exemplo "Enviando código…". */
  loadingTitle?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  title,
  variant = 'primary',
  material = 'solid',
  size = 'large',
  symbol,
  loading = false,
  loadingTitle,
  disabled,
  style,
  onPressIn,
  onPressOut,
  accessibilityState,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const [pressed, setPressed] = useState(false);
  const inactive = !!disabled || loading;

  const palette = {
    primary: { fill: theme.buttonFill, text: theme.buttonText },
    secondary: { fill: theme.secondaryFill, text: theme.secondaryText },
    plain: { fill: 'transparent', text: theme.tint },
    destructive: { fill: 'transparent', text: theme.danger },
  }[variant];

  const height = size === 'large' ? HitTarget.large : HitTarget.minimum + 4;
  const label = loading && loadingTitle ? loadingTitle : title;
  const fadedText = disabled && !loading ? theme.textTertiary : palette.text;

  const content = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ ...accessibilityState, disabled: inactive, busy: loading }}
      disabled={inactive}
      onPressIn={(event) => { setPressed(true); onPressIn?.(event); }}
      onPressOut={(event) => { setPressed(false); onPressOut?.(event); }}
      style={[styles.pressable, { minHeight: height }]}
      {...rest}>
      {loading ? (
        <ActivityIndicator color={palette.text} />
      ) : symbol ? (
        <SymbolView name={symbol} size={20} tintColor={fadedText} weight="semibold" />
      ) : null}
      <Text variant="headline" style={[styles.label, size === 'large' && styles.labelLarge, { color: fadedText }]}>
        {label}
      </Text>
    </Pressable>
  );

  const pressTransform = { transform: [{ scale: pressed ? 0.97 : 1 }] };
  const hasFill = variant === 'primary' || variant === 'secondary';

  if (material === 'glass' && hasFill) {
    return (
      <Glass
        interactive
        tintColor={variant === 'primary' && !disabled ? theme.buttonFill : undefined}
        style={[styles.shape, pressTransform, style]}>
        {content}
      </Glass>
    );
  }

  return (
    <View
      style={[
        styles.shape,
        { backgroundColor: hasFill ? (disabled && !loading ? theme.backgroundElement : palette.fill) : 'transparent' },
        pressed && { opacity: hasFill ? 0.88 : 0.6 },
        pressTransform,
        style,
      ]}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  shape: {
    borderRadius: Radius.capsule,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  pressable: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  label: { textAlign: 'center', flexShrink: 1 },
  labelLarge: { fontSize: 18, lineHeight: 23 },
});
