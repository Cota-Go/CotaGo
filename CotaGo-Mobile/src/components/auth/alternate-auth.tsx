import { useLinkWithOAuth, useLoginWithOAuth, usePrivy } from '@privy-io/expo';
import { CircleUserRound } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { StatusMessage } from '@/components/ui/card';

export type AuthMode = 'auth' | 'link';
export type SocialProvider = 'google' | 'apple' | 'twitter';

const providerNames: Record<SocialProvider, string> = { google: 'Google', apple: 'Apple', twitter: 'X' };

export function SocialAuth({ providers, mode }: { providers: SocialProvider[]; mode: AuthMode }) {
  const { login } = useLoginWithOAuth();
  const { link } = useLinkWithOAuth();
  const { user: currentUser } = usePrivy();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [linked, setLinked] = useState(false);

  if (providers.length === 0) return null;

  async function start(provider: SocialProvider) {
    setBusy(true);
    setMessage('');
    setLinked(false);
    try {
      const user = mode === 'link'
        ? await link({ provider })
        : await login({ provider });
      if (!user || (mode === 'link' && (!currentUser || user.id !== currentUser.id))) throw new Error('Operação não concluída');
      if (mode === 'link') { setLinked(true); setMessage(`${providerNames[provider]} vinculado à sua conta.`); }
    } catch {
      setMessage('Não foi possível concluir a operação. Tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  const verb = mode === 'link' ? 'Vincular' : 'Entrar com';
  return (
    <View style={styles.section}>
      {providers.map((provider) => (
        <Button
          key={provider}
          variant="secondary"
          icon={CircleUserRound}
          title={`${verb} ${providerNames[provider]}`}
          loading={busy}
          disabled={busy}
          onPress={() => void start(provider)}
        />
      ))}
      {message ? <StatusMessage tone={linked ? 'positive' : 'negative'} role="alert">{message}</StatusMessage> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
});
