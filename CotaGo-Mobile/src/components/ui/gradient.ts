import { Platform, type ViewStyle } from 'react-native';

/**
 * Fundo em gradiente que funciona nas três plataformas.
 * iOS/Android usam experimental_backgroundImage do React Native; o react-native-web
 * descarta essa propriedade, então na web usamos o backgroundImage do CSS.
 * A cor sólida de reserva garante contraste mesmo se o gradiente não for desenhado.
 */
export function gradient(value: string, fallback: string): ViewStyle {
  if (Platform.OS === 'web') return { backgroundColor: fallback, backgroundImage: value } as ViewStyle;
  return { backgroundColor: fallback, experimental_backgroundImage: value };
}
