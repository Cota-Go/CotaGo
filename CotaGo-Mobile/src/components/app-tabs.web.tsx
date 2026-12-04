import { Tabs, TabList, TabTrigger, TabSlot, TabTriggerSlotProps, TabListProps } from 'expo-router/ui';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Glass } from '@/components/ui/glass';
import { TabBarInsetContext } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Altura da cápsula de abas + margem, reservada no fim da rolagem de cada tela. */
const WEB_TAB_BAR_SPACE = 96;

/** Na web, a barra de abas imita a barra flutuante do iOS 26: cápsula de vidro no rodapé. */
export default function AppTabs() {
  return (
    <Tabs>
      <TabBarInsetContext value={WEB_TAB_BAR_SPACE}>
        <TabSlot style={{ height: '100%' }} />
      </TabBarInsetContext>
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="home" href="/" asChild>
            <TabButton symbol={{ ios: 'wallet.pass', android: 'account_balance_wallet', web: 'account_balance_wallet' }}>Carteira</TabButton>
          </TabTrigger>
          <TabTrigger name="explore" href="/explore" asChild>
            <TabButton symbol={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }}>Conta</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> & {
  ref?: ComponentProps<typeof Pressable>['ref'];
  symbol: SymbolViewProps['name'];
};

export function TabButton({ children, isFocused, symbol, ...props }: TabButtonProps) {
  const theme = useTheme();
  const color = isFocused ? theme.tint : theme.textSecondary;
  return (
    <Pressable {...props} style={({ pressed }) => [styles.tabButton, isFocused && { backgroundColor: theme.accentSurface }, pressed && styles.pressed]}>
      <SymbolView name={symbol} size={22} tintColor={color} />
      <Text variant="caption" emphasized style={{ color }}>{children}</Text>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  return (
    <View {...props} pointerEvents="box-none" style={styles.tabListContainer}>
      <Glass style={styles.innerContainer}>{props.children}</Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    padding: Spacing.three,
    alignItems: 'center',
  },
  innerContainer: {
    flexDirection: 'row',
    gap: Spacing.one,
    padding: 6,
    borderRadius: Radius.capsule,
    maxWidth: MaxContentWidth,
  },
  tabButton: {
    minWidth: 96,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.capsule,
  },
  pressed: { opacity: 0.7 },
});
