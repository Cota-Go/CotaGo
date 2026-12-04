import { createContext, use, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassGroup } from '@/components/ui/glass';
import { gradient } from '@/components/ui/gradient';
import { MaxContentWidth, ScreenPadding, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ScreenProps = ScrollViewProps & {
  children: ReactNode;
  /** Ações que flutuam em Liquid Glass no rodapé. O conteúdo rola por baixo delas. */
  actions?: ReactNode;
  /** Degradê quente no topo, inspirado nas fotos sépia da glina.tech. */
  hero?: boolean;
};

/**
 * Espaço extra no fim da rolagem quando a tela fica sob uma barra de abas desenhada em JS
 * (web). No iOS e no Android a barra de abas nativa já ajusta a área de conteúdo.
 */
export const TabBarInsetContext = createContext(0);

/** Altura estimada da barra flutuante, para o conteúdo não ficar escondido sob ela. */
const ACTION_BAR_SPACE = 150;

export function Screen({ children, actions, hero, contentContainerStyle, ...rest }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarInset = use(TabBarInsetContext);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.flex, { backgroundColor: theme.background }]}>
      {hero ? (
        <View
          pointerEvents="none"
          style={[styles.hero, gradient(theme.heroGradient, 'transparent')]}
        />
      ) : null}
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Platform.OS === 'ios' ? Spacing.three : insets.top + Spacing.four,
            paddingBottom: (actions ? ACTION_BAR_SPACE : Spacing.five) + tabBarInset + (Platform.OS === 'ios' ? 0 : insets.bottom),
          },
          contentContainerStyle,
        ]}
        {...rest}>
        <View style={styles.column}>{children}</View>
      </ScrollView>
      {actions ? (
        <View pointerEvents="box-none" style={[styles.actionBar, { paddingBottom: Math.max(insets.bottom, Spacing.three) }]}>
          <GlassGroup spacing={10} style={styles.actionGroup}>{actions}</GlassGroup>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { position: 'absolute', top: 0, left: 0, right: 0, height: 420 },
  content: { flexGrow: 1, paddingHorizontal: ScreenPadding, alignItems: 'center' },
  column: { width: '100%', maxWidth: MaxContentWidth, gap: 20, flexGrow: 1 },
  actionBar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: ScreenPadding },
  actionGroup: { gap: 10, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
});
