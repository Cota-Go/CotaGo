import { GlassContainer, GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/**
 * Liquid Glass só existe no iOS 26+. Em versões anteriores, no Android e na web,
 * e quando a pessoa ativa "Reduzir transparência", usamos uma superfície sólida
 * com borda fina, que mantém a mesma forma e hierarquia.
 */
export function useLiquidGlass() {
  const [reduceTransparency, setReduceTransparency] = useState(false);
  useEffect(() => {
    // "Reduzir transparência" só existe no iOS, que é também o único lugar com Liquid Glass.
    if (!supportsGlass || Platform.OS !== 'ios') return;
    void AccessibilityInfo.isReduceTransparencyEnabled().then(setReduceTransparency);
    const sub = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduceTransparency);
    return () => sub.remove();
  }, []);
  return !reduceTransparency && supportsGlass;
}

const supportsGlass = (() => {
  try {
    return isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
  } catch {
    return false;
  }
})();

type GlassProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** regular: padrão da Apple (legível sobre qualquer fundo). clear: só sobre fotos/mídia. */
  variant?: 'regular' | 'clear';
  /** Tinge o vidro. Use só na ação principal (HIG: "tint selectively"). */
  tintColor?: string;
  /** Resposta tátil/elástica nativa ao toque. Use em controles tocáveis. */
  interactive?: boolean;
};

export function Glass({ children, style, variant = 'regular', tintColor, interactive }: GlassProps) {
  const theme = useTheme();
  const glass = useLiquidGlass();

  if (glass) {
    return (
      <GlassView glassEffectStyle={variant} tintColor={tintColor} isInteractive={interactive} style={style}>
        {children}
      </GlassView>
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        { backgroundColor: tintColor ?? theme.glassFallback, borderColor: tintColor ? 'transparent' : theme.glassBorder },
        style,
      ]}>
      {children}
    </View>
  );
}

/** Agrupa peças de vidro próximas para que se fundam, como nos controles do iOS 26. */
export function GlassGroup({ children, spacing = 12, style }: { children: ReactNode; spacing?: number; style?: StyleProp<ViewStyle> }) {
  const glass = useLiquidGlass();
  if (!glass) return <View style={style}>{children}</View>;
  return <GlassContainer spacing={spacing} style={style}>{children}</GlassContainer>;
}

const styles = StyleSheet.create({
  fallback: {
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#241F1B',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
});
