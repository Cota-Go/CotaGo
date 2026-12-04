import { TabList, type TabListProps, TabSlot, TabTrigger, type TabTriggerSlotProps, Tabs } from 'expo-router/ui';
import { House, type LucideIcon, Plus, ReceiptText, UserRound, Wallet } from 'lucide-react-native';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabBarInsetContext } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { BottomNavSpace, HitTarget, MaxContentWidth, Radius, Shadows } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Barra inferior flutuante (DESIGN.md, seção 4): pílula clara com sombra suave,
 * cinco posições com ícone e texto e, no centro, o botão "Investir" em destaque.
 * É a mesma em iOS, Android e web.
 */
export default function AppTabs() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tabs style={[styles.root, { backgroundColor: theme.surface }]}>
      <TabBarInsetContext value={BottomNavSpace}>
        <TabSlot style={styles.slot} />
      </TabBarInsetContext>
      <TabList asChild>
        <TabBar bottom={Math.max(insets.bottom, 12)}>
          <TabTrigger name="index" href="/" asChild><TabButton icon={House}>Início</TabButton></TabTrigger>
          <TabTrigger name="carteira" href="/carteira" asChild><TabButton icon={Wallet}>Carteira</TabButton></TabTrigger>
          <TabTrigger name="investir" href="/investir" asChild><CenterButton /></TabTrigger>
          <TabTrigger name="extrato" href="/extrato" asChild><TabButton icon={ReceiptText}>Extrato</TabButton></TabTrigger>
          <TabTrigger name="perfil" href="/perfil" asChild><TabButton icon={UserRound}>Perfil</TabButton></TabTrigger>
        </TabBar>
      </TabList>
    </Tabs>
  );
}

function TabBar({ bottom, style, ...props }: TabListProps & { bottom: number }) {
  const theme = useTheme();
  return (
    <View pointerEvents="box-none" style={[styles.dock, { bottom }]}>
      <View {...props} accessibilityRole="tablist" style={[styles.bar, { backgroundColor: theme.surface, borderColor: theme.sand }, style]} />
    </View>
  );
}

type SlotProps = Omit<TabTriggerSlotProps, 'ref'> & { ref?: ComponentProps<typeof Pressable>['ref'] };
type ButtonProps = SlotProps & { icon: LucideIcon; children: string };

function TabButton({ icon: Icon, children, isFocused, ...props }: ButtonProps) {
  const theme = useTheme();
  const color = isFocused ? theme.ink : theme.inkMuted;
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={children}
      accessibilityState={{ selected: !!isFocused }}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
      <View style={[styles.iconChip, isFocused && { backgroundColor: theme.sand }]}>
        <Icon size={24} color={color} strokeWidth={isFocused ? 2.25 : 2} />
      </View>
      <Text variant="caption" numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ color, fontFamily: isFocused ? 'Inter_600SemiBold' : 'Inter_500Medium' }}>{children}</Text>
    </Pressable>
  );
}

function CenterButton({ isFocused, ...props }: SlotProps) {
  const theme = useTheme();
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel="Investir"
      accessibilityState={{ selected: !!isFocused }}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
      <View style={[styles.center, { backgroundColor: isFocused ? theme.terracottaDeep : theme.ink, borderColor: theme.surface }]}>
        <Plus size={30} color={theme.onInk} strokeWidth={2.5} />
      </View>
      <Text variant="caption" maxFontSizeMultiplier={1.3} style={{ color: theme.ink, fontFamily: 'Inter_600SemiBold' }}>Investir</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 0, overflow: 'hidden' },
  slot: { flex: 1, minHeight: 0, height: '100%' },
  dock: { position: 'absolute', left: 12, right: 12, alignItems: 'center' },
  bar: {
    width: '100%',
    maxWidth: MaxContentWidth,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    paddingHorizontal: 6,
    paddingTop: 8,
    paddingBottom: 8,
    borderRadius: Radius.card + 4,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    boxShadow: Shadows.nav,
  },
  item: { flex: 1, alignItems: 'center', gap: 2, minHeight: HitTarget.minimum, minWidth: HitTarget.minimum },
  iconChip: { width: 52, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill },
  center: {
    width: HitTarget.center,
    height: HitTarget.center,
    marginTop: -30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
    borderWidth: 4,
    boxShadow: Shadows.nav,
  },
  pressed: { opacity: 0.7 },
});
