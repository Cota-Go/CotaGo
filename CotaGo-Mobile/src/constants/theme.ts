/**
 * Design tokens do CotaGo.
 *
 * Combina duas fontes:
 * - Apple Human Interface Guidelines (iOS 26): tipografia SF Pro com a escala
 *   Dynamic Type, alvos de toque de 44 pt, cantos concêntricos e Liquid Glass
 *   apenas na camada de navegação e controles.
 * - Branding Glina (guia do Desafio 08): neutros quentes creme/areia, texto café,
 *   ação principal em grafite quente e acentos bronze/caramelo.
 *
 * Os valores de contraste comentados seguem WCAG 2.1 sobre o fundo indicado.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    /** Fundo das telas: off-white neutro e levemente quente (não amarelado). */
    background: '#F6F5F2',
    backgroundAlt: '#EFEDE8',
    /** Cartões: brancos, sem borda, com sombra suave (ver Shadows.card). */
    surface: '#FFFFFF',
    /** Preenchimentos de controles (systemFill). */
    backgroundElement: '#EFEDE8',
    backgroundSelected: '#E6E2DA',
    separator: 'rgba(36, 31, 27, 0.08)',

    /** label: grafite quase preto (16:1 sobre o fundo). */
    text: '#1C1916',
    /** secondaryLabel: 5,4:1. */
    textSecondary: '#6B6660',
    /** tertiaryLabel: só placeholder e desabilitado. */
    textTertiary: '#A8A29A',

    /** Cor de destaque (tint). Marrom: 7,3:1, seguro para texto. */
    tint: '#6E4B2A',
    /** Bronze: só decorativo (ícones, selos, linhas). */
    accent: '#B08A63',
    accentSoft: '#CFAF85',
    /** Fundo marrom bem claro de ícones e selos. */
    accentSurface: '#F2EBE2',

    /** Botão principal: grafite com texto marfim. */
    buttonFill: '#1F1B17',
    buttonText: '#F7F3EC',
    /** Botão secundário. */
    secondaryFill: '#EFEDE8',
    secondaryText: '#1F1B17',

    success: '#15803D',
    successSurface: '#E3F5E9',
    warning: '#8A5A00',
    warningSurface: '#F7EEDC',
    danger: '#B42318',
    dangerSurface: '#FBEAE8',

    /** Superfície de fallback quando o Liquid Glass não está disponível. */
    glassFallback: 'rgba(255, 255, 255, 0.92)',
    glassBorder: 'rgba(28, 25, 22, 0.08)',
    /** Brilho bronze bem leve no topo das telas. */
    heroGradient: 'radial-gradient(120% 70% at 100% 0%, rgba(207, 175, 133, 0.28) 0%, rgba(246, 245, 242, 0) 60%)',

    /** Cartão escuro de destaque (saldo, entrada): grafite → café com brilho bronze. */
    featureBackground: 'radial-gradient(90% 120% at 100% 0%, rgba(207, 175, 133, 0.55) 0%, rgba(207, 175, 133, 0) 55%), linear-gradient(145deg, #1F1B17 0%, #2E2620 60%, #4A3524 100%)',
    featureText: '#F7F3EC',
    featureTextSecondary: 'rgba(247, 243, 236, 0.68)',
    featureChip: 'rgba(247, 243, 236, 0.12)',
    featureAccent: '#E2C49B',
    /** Gradiente bronze dos ícones. */
    accentGradient: 'linear-gradient(145deg, #CFAF85 0%, #8C6440 100%)',
  },
  dark: {
    /** Tema escuro do Hacklab Glina. */
    background: '#241F1B',
    backgroundAlt: '#2A2520',
    surface: '#302B25',
    backgroundElement: '#3C352D',
    backgroundSelected: '#4A4238',
    separator: '#4A4238',

    text: '#F2EFE7',
    textSecondary: '#B8B0A4',
    textTertiary: '#7D766B',

    tint: '#CFAF85',
    accent: '#BE9983',
    accentSoft: '#CFAF85',
    accentSurface: '#3C3229',

    /** No escuro a ação principal inverte, como nos apps da Apple. */
    buttonFill: '#EAE6DC',
    buttonText: '#241F1B',
    secondaryFill: '#3C352D',
    secondaryText: '#F2EFE7',

    success: '#6CCB8C',
    successSurface: '#1F3527',
    warning: '#E3B341',
    danger: '#F2867C',
    dangerSurface: '#3D2321',

    glassFallback: 'rgba(48, 43, 37, 0.94)',
    glassBorder: 'rgba(242, 239, 231, 0.10)',
    heroGradient: 'linear-gradient(180deg, #3A3027 0%, #2A2520 45%, #241F1B 100%)',
    warningSurface: '#3A2F1C',
    featureBackground: 'linear-gradient(145deg, #3A3027 0%, #4A3524 100%)',
    featureText: '#F7F3EC',
    featureTextSecondary: 'rgba(247, 243, 236, 0.68)',
    featureChip: 'rgba(247, 243, 236, 0.12)',
    featureAccent: '#E2C49B',
    accentGradient: 'linear-gradient(145deg, #CFAF85 0%, #8C6440 100%)',
  },
} as const;

export type ThemeColors = { [K in keyof typeof Colors.light]: string };
export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** SF Pro (fonte do sistema). */
    sans: 'system-ui',
    /** New York: usada só em rótulos curtos, como a Glina usa a Newsreader. */
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

/**
 * Estilos de texto do iOS (HIG > Typography > iOS Dynamic Type sizes, tamanho "Large").
 * Os pesos de títulos usam a variante enfatizada, como nas barras de navegação do iOS.
 * O corpo usa entrelinha mais solta (24 pt) para leitura confortável por pessoas 55+.
 * O tamanho escala com o Texto Dinâmico do aparelho (allowFontScaling fica ligado).
 */
export const Typography = {
  largeTitle: { fontSize: 34, lineHeight: 40, fontWeight: '700', letterSpacing: -0.8 },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.5 },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.3 },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '600', letterSpacing: -0.2 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.43 },
  body: { fontSize: 17, lineHeight: 24, fontWeight: '400', letterSpacing: -0.43 },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '400', letterSpacing: -0.31 },
  subheadline: { fontSize: 15, lineHeight: 20, fontWeight: '400', letterSpacing: -0.23 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400', letterSpacing: -0.08 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400', letterSpacing: 0 },
  /** Valores em reais e quantidade de cotas. */
  amount: { fontSize: 44, lineHeight: 50, fontWeight: '700', letterSpacing: -1.2, fontVariant: ['tabular-nums'] },
  /** Rótulo curto em caixa alta, espaçado, na cor de destaque. */
  eyebrow: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 1.6, textTransform: 'uppercase' },
} as const;

export type TypographyVariant = keyof typeof Typography;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/** Margem lateral padrão do iPhone. */
export const ScreenPadding = 20;

/**
 * Raios concêntricos: o raio interno = raio externo - espaçamento interno,
 * como pede o Liquid Glass. Cartão 26 com padding 16 → controles internos 10+.
 */
export const Radius = {
  small: 10,
  field: 14,
  icon: 12,
  card: 24,
  sheet: 38,
  capsule: 999,
} as const;

/** Alvo de toque mínimo (HIG: 44×44 pt). Botões principais usam 56 para 55+. */
/** Sombras suaves e difusas, no lugar de bordas (aparência de app moderno do iOS). */
export const Shadows = {
  card: '0px 1px 2px rgba(28, 25, 22, 0.04), 0px 8px 24px rgba(28, 25, 22, 0.06)',
  feature: '0px 12px 32px rgba(31, 27, 23, 0.28)',
  floating: '0px 8px 28px rgba(28, 25, 22, 0.14)',
} as const;

export const HitTarget = { minimum: 44, large: 56 } as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
