import { useLinkEmail, useLinkWithOAuth, useLoginWithOAuth, usePrivy } from '@privy-io/expo';
import { useState } from 'react';
import { ActivityIndicator, Button, StyleSheet, Text, TextInput, View } from 'react-native';

export type AuthMode = 'auth' | 'link';
export type SocialProvider = 'google' | 'apple' | 'twitter';

// The user must be authenticated before adding another verified login method.
export function EmailLink() {
  const { sendCode, linkWithCode } = useLinkEmail();
  const { user: currentUser } = usePrivy();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function send() {
    setBusy(true);
    setMessage('');
    try {
      const result = await sendCode({ email: email.trim() });
      if (!result.success) throw new Error('Envio não confirmado');
      setSent(true);
    } catch {
      setMessage('Não foi possível enviar o código. Confira o e-mail e tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setMessage('');
    try {
      const user = await linkWithCode({ email: email.trim(), code: code.trim() });
      if (!currentUser || !user || user.id !== currentUser.id) throw new Error('Vinculação não confirmada');
      setCode('');
      setMessage('E-mail vinculado à sua conta.');
    } catch {
      setMessage('Não foi possível vincular o e-mail. Confira o código e tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.section}>
      <Text style={styles.label}>E-mail para vincular</Text>
      <TextInput accessibilityLabel="E-mail para vincular" style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" editable={!busy && !sent} />
      {sent ? <>
        <Text style={styles.label}>Código recebido por e-mail</Text>
        <TextInput accessibilityLabel="Código recebido por e-mail" style={styles.input} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" editable={!busy} />
        <Button title="Vincular e-mail" disabled={busy || !code.trim()} onPress={() => void verify()} />
        <Button title="Trocar e-mail" disabled={busy} onPress={() => { setSent(false); setCode(''); setMessage(''); }} />
      </> : <Button title="Enviar código por e-mail" disabled={busy || !email.trim()} onPress={() => void send()} />}
      {busy ? <ActivityIndicator /> : null}
      {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
    </View>
  );
}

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
  label: { fontSize: 17, color: '#252b36' },
  input: { borderWidth: 1, borderColor: '#667085', borderRadius: 8, minHeight: 50, paddingHorizontal: 12, fontSize: 18, color: '#101828' },
  message: { color: '#394150', fontSize: 16 },
});
