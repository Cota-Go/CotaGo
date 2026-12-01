import { usePrivy } from '@privy-io/expo';
import { useLinkWithPasskey, useLoginWithPasskey } from '@privy-io/expo/passkey';
import { useRef, useState } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';

type ActionProps = { disabled?: boolean };

// Passkeys require an HTTPS origin hosting the app's association files.
function configuredRelyingParty(): string | null {
  const value = process.env.EXPO_PUBLIC_PRIVY_PASSKEY_RP?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function PasskeyAuthActions({ disabled }: ActionProps) {
  const relyingParty = configuredRelyingParty();
  if (!relyingParty || process.env.EXPO_OS === 'web') return null;
  return <PasskeyAuthContent relyingParty={relyingParty} disabled={disabled} />;
}

function PasskeyAuthContent({ relyingParty, disabled }: ActionProps & { relyingParty: string }) {
  const { user } = usePrivy();
  const { loginWithPasskey } = useLoginWithPasskey();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);

  async function submit() {
    if (disabled || busy || pending.current || user) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await loginWithPasskey({ relyingParty });
      if (!result) throw new Error('Passkey authentication was not completed');
    } catch {
      setError('Não foi possível concluir o acesso com chave de acesso. Tente novamente.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <View style={styles.group}>
      <Button title={busy ? 'Aguarde...' : 'Entrar com chave de acesso'} disabled={disabled || busy || !!user} onPress={() => void submit()} />
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function PasskeyLinkAction({ disabled }: ActionProps) {
  const relyingParty = configuredRelyingParty();
  if (!relyingParty || process.env.EXPO_OS === 'web') return null;
  return <PasskeyLinkContent relyingParty={relyingParty} disabled={disabled} />;
}

function PasskeyLinkContent({ relyingParty, disabled }: ActionProps & { relyingParty: string }) {
  const { user } = usePrivy();
  const { linkWithPasskey } = useLinkWithPasskey();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const pending = useRef(false);

  async function submit() {
    if (disabled || busy || pending.current || !user) return;
    pending.current = true;
    setBusy(true);
    setMessage('');
    setError(false);
    try {
      const result = await linkWithPasskey({ relyingParty });
      if (!result || result.id !== user.id) throw new Error('Passkey link was not confirmed');
      setMessage('Chave de acesso vinculada à sua conta.');
    } catch {
      setError(true);
      setMessage('Não foi possível vincular a chave de acesso. Tente novamente.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (!user) return null;
  return (
    <View style={styles.group}>
      <Text style={styles.text}>Use uma chave de acesso para entrar nesta mesma conta em seus próximos acessos.</Text>
      <Button title={busy ? 'Aguarde...' : 'Vincular chave de acesso'} disabled={disabled || busy} onPress={() => void submit()} />
      {message ? <Text accessibilityRole={error ? 'alert' : 'text'} style={error ? styles.error : styles.text}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  text: { color: '#252b36', fontSize: 16 },
  error: { color: '#a52727', fontSize: 16 },
});
