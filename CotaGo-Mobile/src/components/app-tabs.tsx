import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/**
 * No iOS 26 a barra de abas nativa já é Liquid Glass e flutua sobre o conteúdo.
 * Por isso não pintamos fundo no iOS (um fundo sólido anularia o vidro);
 * só aplicamos a cor de destaque da marca. No Android mantemos a superfície creme.
 */
export default function AppTabs() {
  const theme = useTheme();
  const ios = Platform.OS === 'ios';

  return (
    <NativeTabs
      tintColor={theme.tint}
      iconColor={{ default: theme.textSecondary, selected: theme.tint }}
      labelStyle={{ default: { color: theme.textSecondary }, selected: { color: theme.tint } }}
      minimizeBehavior="onScrollDown"
      {...(ios ? {} : { backgroundColor: theme.background, indicatorColor: theme.accentSurface })}>
      <NativeTabs.Trigger name="index" contentStyle={{ backgroundColor: theme.background }}>
        <NativeTabs.Trigger.Label>Carteira</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'wallet.pass', selected: 'wallet.pass.fill' }}
          src={require('@/assets/images/tabIcons/explore.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="explore" contentStyle={{ backgroundColor: theme.background }}>
        <NativeTabs.Trigger.Label>Conta</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }}
          src={require('@/assets/images/tabIcons/home.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
