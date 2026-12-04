import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { type ThemeColor, Typography, type TypographyVariant } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type TextProps = RNTextProps & {
  /** Estilo de texto do iOS (HIG). Padrão: body. */
  variant?: TypographyVariant;
  color?: ThemeColor;
  /** Peso enfatizado (symbolic trait "bold" do iOS). */
  emphasized?: boolean;
  align?: 'left' | 'center' | 'right';
};

const defaultColor: Partial<Record<TypographyVariant, ThemeColor>> = {
  eyebrow: 'tint',
  footnote: 'textSecondary',
  caption: 'textSecondary',
};

export function Text({ variant = 'body', color, emphasized, align, style, ...rest }: TextProps) {
  const theme = useTheme();
  const base = Typography[variant];
  return (
    <RNText
      maxFontSizeMultiplier={variant === 'amount' || variant === 'largeTitle' ? 1.6 : 2.4}
      style={[
        base,
        { color: theme[color ?? defaultColor[variant] ?? 'text'] },
        emphasized && { fontWeight: base.fontWeight === '400' ? '600' : '700' },
        align && { textAlign: align },
        style,
      ]}
      {...rest}
    />
  );
}
