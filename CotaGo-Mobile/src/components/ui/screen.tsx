import { ChevronLeft } from 'lucide-react-native';
import { createContext, use, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { gradient } from '@/components/ui/gradient';
import { Text } from '@/components/ui/text';
import { HitTarget, MaxContentWidth, Radius, ScreenPadding, SectionGap, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Espaço reservado no fim da rolagem para a barra de navegação flutuante. */
export const TabBarInsetContext = createContext(0);

type ScreenProps = {
  /** Conteúdo do topo (saudação, título). Fica sobre o degradê. */
  header?: ReactNode;
  /** Título simples do topo, quando não há header customizado. */
  title?: string;
  subtitle?: string;
  /** Mostra "Voltar" com seta no topo. */
  onBack?: () => void;
  /** Ação secundária à direita do topo. */
  headerRight?: ReactNode;
  /** Conteúdo da folha branca. */
  children: ReactNode;
};

/**
 * Layout padrão (DESIGN.md, seção 4): topo com degradê creme-terracota e uma folha branca
 * de cantos de 28 que sobe sobre ele. Largura máxima de 480 em telas grandes.
 */
export function Screen({ header, title, subtitle, onBack, headerRight, children }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarInset = use(TabBarInsetContext);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.flex, { backgroundColor: theme.surface }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={styles.flex}
        contentContainerStyle={[styles.scroll, { backgroundColor: theme.surface }]}>
        <View style={[styles.top, { paddingTop: insets.top + Spacing.four }, gradient(theme.headerGradient, theme.headerFrom)]}>
          <View style={styles.column}>
            {onBack || headerRight ? (
              <View style={styles.topBar}>
                {onBack ? (
                  <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={onBack} hitSlop={8} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
                    <ChevronLeft size={24} color={theme.ink} strokeWidth={2} />
                    <Text variant="labelStrong">Voltar</Text>
                  </Pressable>
                ) : <View />}
                {headerRight}
              </View>
            ) : null}
            {header ?? (
              <View style={styles.titleBlock}>
                {title ? <Text variant="title" accessibilityRole="header">{title}</Text> : null}
                {subtitle ? <Text variant="callout" color="inkMuted">{subtitle}</Text> : null}
              </View>
            )}
          </View>
        </View>
        <View style={[styles.sheet, { backgroundColor: theme.surface, paddingBottom: Spacing.five + tabBarInset + insets.bottom }]}>
          <View style={[styles.column, styles.sheetColumn]}>{children}</View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },
  top: { paddingHorizontal: ScreenPadding, paddingBottom: Spacing.five + Radius.sheet, alignItems: 'center' },
  column: { width: '100%', maxWidth: MaxContentWidth },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.three },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: HitTarget.minimum, paddingRight: 12 },
  pressed: { opacity: 0.6 },
  titleBlock: { gap: 6 },
  sheet: {
    flexGrow: 1,
    marginTop: -Radius.sheet,
    paddingTop: Spacing.five,
    paddingHorizontal: ScreenPadding,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    alignItems: 'center',
  },
  sheetColumn: { gap: SectionGap, flexGrow: 1 },
});
