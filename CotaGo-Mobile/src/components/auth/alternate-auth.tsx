import { useLinkEmail, useLinkSMS, useLinkWithOAuth, useLoginWithOAuth, useLoginWithSMS, usePrivy } from '@privy-io/expo';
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

// These components must only be enabled after the corresponding methods are
// configured for the current Privy app and environment.
export function SmsAuth({ enabled, mode }: { enabled: boolean; mode: AuthMode }) {
  const login = useLoginWithSMS();
  const link = useLinkSMS();
  const { user: currentUser } = usePrivy();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  if (!enabled) return null;

  async function send() {
    const number = phone.trim();
    if (!/^\+[1-9]\d{7,14}$/.test(number)) {
      setMessage('Informe o telefone com código do país, por exemplo +5511999999999.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const result = await (mode === 'link' ? link.sendCode({ phone: number }) : login.sendCode({ phone: number }));
      if (!result.success) throw new Error('SMS não enviado');
      setSent(true);
    } catch {
      setMessage('Não foi possível enviar o código por SMS. Confira o número e tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setMessage('');
    try {
      const credentials = { phone: phone.trim(), code: code.trim() };
      const user = mode === 'link'
        ? await link.linkWithCode(credentials)
        : await login.loginWithCode(credentials);
      if (!user || (mode === 'link' && (!currentUser || user.id !== currentUser.id))) throw new Error('Código não confirmado');
      setCode('');
      if (mode === 'link') setMessage('Telefone vinculado à sua conta.');
    } catch {
      setMessage(mode === 'link'
        ? 'Não foi possível vincular o telefone. Confira o código e tente novamente.'
        : 'Não foi possível confirmar o código. Confira-o e tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.section}>
      <Text style={styles.label}>Telefone com código do país</Text>
      <TextInput accessibilityLabel="Telefone com código do país" style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" editable={!busy && !sent} placeholder="+5511999999999" />
      {sent ? <>
        <Text style={styles.label}>Código recebido por SMS</Text>
        <TextInput accessibilityLabel="Código recebido por SMS" style={styles.input} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" editable={!busy} />
        <Button title={mode === 'link' ? 'Vincular telefone' : 'Confirmar código'} disabled={busy || !code.trim()} onPress={() => void verify()} />
        <Button title="Trocar telefone" disabled={busy} onPress={() => { setSent(false); setCode(''); setMessage(''); }} />
      </> : <Button title="Enviar código por SMS" disabled={busy || !phone.trim()} onPress={() => void send()} />}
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
