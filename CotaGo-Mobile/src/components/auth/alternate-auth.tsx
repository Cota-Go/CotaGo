import { useLinkWithOAuth, useLoginWithOAuth, usePrivy } from '@privy-io/expo';
import { useState } from 'react';
import { ActivityIndicator, Button, StyleSheet, Text, View } from 'react-native';

export type AuthMode = 'auth' | 'link';
export type SocialProvider = 'google' | 'apple' | 'twitter';

const providerNames: Record<SocialProvider, string> = { google: 'Google', apple: 'Apple', twitter: 'X' };

export function SocialAuth({ providers, mode }: { providers: SocialProvider[]; mode: AuthMode }) {
  const { login } = useLoginWithOAuth();
  const { link } = useLinkWithOAuth();
  const { user: currentUser } = usePrivy();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  if (providers.length === 0) return null;

  async function start(provider: SocialProvider) {
    setBusy(true);
    setMessage('');
    try {
      const user = mode === 'link'
        ? await link({ provider })
        : await login({ provider });
      if (!user || (mode === 'link' && (!currentUser || user.id !== currentUser.id))) throw new Error('Operação não concluída');
      if (mode === 'link') setMessage(`${providerNames[provider]} vinculado à sua conta.`);
    } catch {
      setMessage('Não foi possível concluir a operação. Tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  const verb = mode === 'link' ? 'Vincular' : 'Entrar com';
  return (
    <View style={styles.section}>
      {providers.map((provider) => <Button key={provider} title={`${verb} ${providerNames[provider]}`} disabled={busy} onPress={() => void start(provider)} />)}
      {busy ? <ActivityIndicator /> : null}
      {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  message: { color: '#394150', fontSize: 16 },
});
