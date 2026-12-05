import { Exo2_300Light, Exo2_800ExtraBold } from '@expo-google-fonts/exo-2';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, useFonts } from '@expo-google-fonts/inter';
import { PrivyProvider } from '@privy-io/expo';
import { DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { AuthGate } from '@/components/auth-gate';
import { Colors } from '@/constants/theme';
import { WalletDataProvider } from '@/state/wallet-data';

const colors = Colors.light;

/** Tema de navegação com as cores Glina (DESIGN.md, seção 2). O app é sempre claro. */
const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.terracottaStrong,
    background: colors.bg,
    card: colors.surface,
    text: colors.ink,
    border: colors.sand,
    notification: colors.negative,
  },
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // Exo 2 (títulos e números) e Inter (texto). O splash continua visível até as fontes
  // carregarem (AnimatedSplashOverlay o esconde); se falharem, usamos a fonte do sistema.
  const [fontsLoaded, fontError] = useFonts({ Exo2_300Light, Exo2_800ExtraBold, Inter_400Regular, Inter_500Medium, Inter_600SemiBold });
  const appId = process.env.EXPO_PUBLIC_PRIVY_APP_ID;
  const clientId = process.env.EXPO_PUBLIC_PRIVY_CLIENT_ID;
  if (!appId || !clientId) {
    throw new Error('Configure EXPO_PUBLIC_PRIVY_APP_ID e EXPO_PUBLIC_PRIVY_CLIENT_ID para iniciar.');
  }
  if (!fontsLoaded && !fontError) return null;

  return (
    <PrivyProvider appId={appId} clientId={clientId} config={{ embedded: { ethereum: { createOnLogin: 'off' } } }}>
      <ThemeProvider value={navigationTheme}>
        <AnimatedSplashOverlay />
        <AuthGate>
          <WalletDataProvider><AppTabs /></WalletDataProvider>
        </AuthGate>
      </ThemeProvider>
    </PrivyProvider>
  );
}
