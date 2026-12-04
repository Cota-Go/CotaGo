/**
 * Design tokens do CotaGo — ver DESIGN.md (seção 2).
 * Paleta Glina, tipografia Exo 2 (títulos e números) + Inter (texto), público 55+.
 * Contrastes comentados seguem WCAG 2.1 sobre o fundo creme #F4F1EC.
 */

import '@/global.css';

import { Platform } from 'react-native';

const palette = {
  bg: '#F4F1EC',
  surface: '#FFFFFF',
  surfaceWarm: '#FAF6F1',
  headerFrom: '#F3E6DA',
  headerTo: '#E8D3C2',
  /** Texto principal, botão primário, barra de navegação: 15,6:1. */
  ink: '#231F1C',
  /** Texto secundário: 6,0:1. */
  inkMuted: '#6B5B50',
  /** Só decorativo (nunca texto sobre claro). */
  terracotta: '#C49A82',
  /** Texto e ícones de destaque, links: 4,6:1 sobre o creme, 5,1:1 sobre branco. */
  terracottaStrong: '#A26B4E',
  terracottaDeep: '#8A5A41',
  sand: '#E5DCD2',
  positive: '#2F7D5B',
  positiveSurface: '#E6F2EC',
  negative: '#B3261E',
  negativeSurface: '#FBE9E7',
  info: '#2B5C8A',
  infoSurface: '#E6EEF6',
} as const;

const light = {
  ...palette,
  // Nomes usados pelos componentes legados (themed-text, hint-row etc.).
  background: palette.bg,
  text: palette.ink,
  textSecondary: palette.inkMuted,
  backgroundElement: palette.surfaceWarm,
  backgroundSelected: palette.sand,
  separator: palette.sand,
  tint: palette.terracottaStrong,
  /** Texto sobre fundo escuro (botão primário, botão central). */
  onInk: '#F4F1EC',
  /** Degradê do topo das telas — o único degradê do app. */
  headerGradient: `linear-gradient(135deg, ${palette.headerFrom} 0%, ${palette.headerTo} 100%)`,
};

export const Colors = { light, dark: light } as const;

export type ThemeColors = typeof light;
export type ThemeColor = keyof ThemeColors;

/** Famílias carregadas em src/app/_layout.tsx (@expo-google-fonts). */
export const FontFamily = {
  displayLight: 'Exo2_300Light',
  display: 'Exo2_800ExtraBold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
} as const;

export const Fonts = Platform.select({
  web: { sans: 'var(--font-display)', serif: 'var(--font-serif)', rounded: 'var(--font-rounded)', mono: 'var(--font-mono)' },
  default: { sans: FontFamily.body, serif: 'serif', rounded: FontFamily.body, mono: 'monospace' },
});

const tabular = { fontVariant: ['tabular-nums'] as 'tabular-nums'[] };

/**
 * Escala de texto (DESIGN.md: mínimo 16, corpo 18, rótulos ≥ 14, saldo 40–48).
 * Com fontes customizadas o peso vem da família, então não usamos fontWeight.
 */
export const Typography = {
  /** Saldo e valores principais. */
  display: { fontFamily: FontFamily.display, fontSize: 44, lineHeight: 52, letterSpacing: -0.5, ...tabular },
  /** Título da tela / saudação. */
  title: { fontFamily: FontFamily.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.2 },
  /** Título de seção. */
  section: { fontFamily: FontFamily.display, fontSize: 20, lineHeight: 26 },
  /** Valor em card. */
  amount: { fontFamily: FontFamily.display, fontSize: 24, lineHeight: 30, ...tabular },
  body: { fontFamily: FontFamily.body, fontSize: 18, lineHeight: 26 },
  bodyStrong: { fontFamily: FontFamily.semibold, fontSize: 18, lineHeight: 26 },
  callout: { fontFamily: FontFamily.body, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: FontFamily.medium, fontSize: 16, lineHeight: 22 },
  labelStrong: { fontFamily: FontFamily.semibold, fontSize: 16, lineHeight: 22 },
  /** Menor texto permitido. */
  caption: { fontFamily: FontFamily.medium, fontSize: 14, lineHeight: 20 },
  button: { fontFamily: FontFamily.semibold, fontSize: 18, lineHeight: 24 },
  money: { fontFamily: FontFamily.semibold, fontSize: 18, lineHeight: 26, ...tabular },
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

export const ScreenPadding = 20;
/** Espaço entre seções (DESIGN.md: 32). */
export const SectionGap = 32;

export const Radius = {
  tile: 14,
  field: 16,
  card: 24,
  sheet: 28,
  pill: 9999,
} as const;

/** Sombras muito suaves e quentes. */
export const Shadows = {
  card: '0px 8px 24px rgba(35, 31, 28, 0.06)',
  nav: '0px 10px 30px rgba(35, 31, 28, 0.12)',
} as const;

/** Alvos de toque (DESIGN.md: ≥ 48; botão principal 56; botão central 64). */
export const HitTarget = { minimum: 48, large: 56, center: 64 } as const;

/** Largura máxima do conteúdo em telas grandes. */
export const MaxContentWidth = 480;
/** Espaço reservado para a barra de navegação flutuante. */
export const BottomNavSpace = 120;
export const BottomTabInset = 0;
