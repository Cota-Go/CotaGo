import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { type ThemeColor, Typography, type TypographyVariant } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type TextProps = RNTextProps & {
  /** Estilo de texto (DESIGN.md: mínimo 16, corpo 18). Padrão: body. */
  variant?: TypographyVariant;
  color?: ThemeColor;
  align?: 'left' | 'center' | 'right';
};

const defaultColor: Partial<Record<TypographyVariant, ThemeColor>> = { caption: 'inkMuted' };

export function Text({ variant = 'body', color, align, style, ...rest }: TextProps) {
  const theme = useTheme();
  return (
    <RNText
      // O layout precisa aguentar fonte a 200%; números grandes param um pouco antes.
      maxFontSizeMultiplier={variant === 'display' ? 1.6 : 2}
      style={[Typography[variant], { color: theme[color ?? defaultColor[variant] ?? 'ink'] as string }, align && { textAlign: align }, style]}
      {...rest}
    />
  );
}
