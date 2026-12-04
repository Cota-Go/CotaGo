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
    /** Fundo das telas (equivale a systemGroupedBackground). Creme Glina. */
    background: '#FAF8F3',
    /** Fundo alternativo e topo do degradê de boas-vindas. Areia Glina. */
    backgroundAlt: '#F4F2ED',
    /** Cartões e grupos (secondarySystemGroupedBackground). */
    surface: '#FFFFFF',
    /** Preenchimentos de controles (equivale a systemFill). Linho Glina. */
    backgroundElement: '#EAE6DC',
    backgroundSelected: '#E4DBCE',
    separator: '#E4DBCE',

    /** label: 15,4:1 sobre creme. */
    text: '#241F1B',
    /** secondaryLabel: 5,1:1 sobre creme. */
    textSecondary: '#6C6A66',
    /** tertiaryLabel: só placeholder e desabilitado. */
    textTertiary: '#ABA59A',

    /** Cor de destaque do app (tint). Marrom: 7,3:1 sobre creme, seguro para texto. */
    tint: '#6E4B2A',
    /** Marrom claro: só decorativo (ícones grandes, selos, linhas). */
    accent: '#A07A5A',
    /** Caramelo: fundo de destaque com texto grafite (7,0:1). */
    accentSoft: '#CFAF85',
    /** Fundo marrom bem claro para ícones e selos (texto marrom: 6,3:1). */
    accentSurface: '#EFE6DA',

    /** Botão principal: grafite quente com texto marfim (11,6:1). */
    buttonFill: '#2C2924',
    buttonText: '#F2EFE7',
    /** Botão secundário: linho com texto grafite. */
    secondaryFill: '#EAE6DC',
    secondaryText: '#2C2924',

    success: '#15803D',
    successSurface: '#DCFCE7',
    warning: '#8A5A00',
    danger: '#B42318',
    dangerSurface: '#FBEAE8',

    /** Superfície de fallback quando o Liquid Glass não está disponível. */
    glassFallback: 'rgba(250, 248, 243, 0.94)',
    glassBorder: 'rgba(36, 31, 27, 0.08)',
    heroGradient: 'linear-gradient(180deg, #E9DDCC 0%, #F4F2ED 45%, #FAF8F3 100%)',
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
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: 0.37 },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: 0.36 },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: 0.35 },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '600', letterSpacing: 0.38 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.43 },
  body: { fontSize: 17, lineHeight: 24, fontWeight: '400', letterSpacing: -0.43 },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '400', letterSpacing: -0.31 },
  subheadline: { fontSize: 15, lineHeight: 20, fontWeight: '400', letterSpacing: -0.23 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400', letterSpacing: -0.08 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400', letterSpacing: 0 },
  /** Valores em reais e quantidade de cotas. */
  amount: { fontSize: 40, lineHeight: 46, fontWeight: '600', letterSpacing: 0.4, fontVariant: ['tabular-nums'] },
  /** Rótulo curto em New York, caixa alta, na cor de destaque. */
  eyebrow: { fontSize: 13, lineHeight: 18, fontWeight: '600', letterSpacing: 1.4, textTransform: 'uppercase', fontFamily: Fonts?.serif },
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
  card: 26,
  sheet: 38,
  capsule: 999,
} as const;

/** Alvo de toque mínimo (HIG: 44×44 pt). Botões principais usam 56 para 55+. */
export const HitTarget = { minimum: 44, large: 56 } as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
