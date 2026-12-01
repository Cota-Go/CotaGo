import { usePrivy } from '@privy-io/expo';
import { useRef, useState } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';

type PasskeySdk = typeof import('@privy-io/expo/passkey');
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

// Load the native module only when configured. Older development builds may not
// include react-native-passkeys; those builds must keep the existing login usable.
function loadPasskeySdk(): PasskeySdk | null {
  if (process.env.EXPO_OS === 'web') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- avoid loading a missing native module before passkeys are configured
    return require('@privy-io/expo/passkey') as PasskeySdk;
  } catch {
    return null;
  }
}

export function PasskeyAuthActions({ disabled }: ActionProps) {
  const relyingParty = configuredRelyingParty();
  if (!relyingParty) return null;
  const sdk = loadPasskeySdk();
  if (!sdk) return null;
  return <PasskeyAuthContent sdk={sdk} relyingParty={relyingParty} disabled={disabled} />;
}

function PasskeyAuthContent({ sdk, relyingParty, disabled }: ActionProps & { sdk: PasskeySdk; relyingParty: string }) {
  const { user } = usePrivy();
  const { loginWithPasskey } = sdk.useLoginWithPasskey();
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
  if (!relyingParty) return null;
  const sdk = loadPasskeySdk();
  if (!sdk) return null;
  return <PasskeyLinkContent sdk={sdk} relyingParty={relyingParty} disabled={disabled} />;
}

function PasskeyLinkContent({ sdk, relyingParty, disabled }: ActionProps & { sdk: PasskeySdk; relyingParty: string }) {
  const { user } = usePrivy();
  const { linkWithPasskey } = sdk.useLinkWithPasskey();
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
