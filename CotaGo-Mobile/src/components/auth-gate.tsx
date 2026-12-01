import { useLoginWithEmail, usePrivy } from '@privy-io/expo';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Button, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SmsAuth, SocialAuth } from '@/components/auth/alternate-auth';
import { smsEnabled, socialProviders } from '@/components/auth/auth-config';
import { PasskeyAuthActions } from '@/components/passkey-actions';

const apiUrl = process.env.EXPO_PUBLIC_API_URL;

// Apenas códigos conhecidos são exibidos durante o desenvolvimento; erros brutos
// podem conter dados pessoais e não devem ser enviados aos logs.
function reportEmailAuthError(error: unknown) {
  if (!__DEV__) return;
  const known = ['invalid_native_app_id', 'invalid_client_id', 'invalid_origin', 'rate_limit', 'invalid_app_id', 'email_auth_disabled'];
  const candidates: string[] = [];
  if (error && typeof error === 'object') {
    const value = error as { code?: unknown; type?: unknown; message?: unknown; status?: unknown; error?: { code?: unknown } };
    for (const candidate of [value.code, value.type, value.message, value.error?.code]) {
      if (typeof candidate === 'string') candidates.push(candidate.toLowerCase());
    }
    const code = known.find((item) => candidates.some((candidate) => candidate.includes(item)));
    const status = typeof value.status === 'number' && value.status >= 400 && value.status <= 599 ? value.status : undefined;
    console.warn('[Privy] Falha no envio do código:', code ?? 'causa não identificada', status ? `HTTP ${status}` : '');
    return;
  }
  console.warn('[Privy] Falha no envio do código: causa não identificada');
}

export function AuthGate({ children }: { children: ReactNode }) {
  const { user } = usePrivy();
  return <AuthGateContent key={user?.id ?? 'anonymous'}>{children}</AuthGateContent>;
}

function AuthGateContent({ children }: { children: ReactNode }) {
  const { user, isReady, error: privyError, getAccessToken, logout } = usePrivy();
  const { sendCode, loginWithCode } = useLoginWithEmail();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [method, setMethod] = useState<'email' | 'sms'>('email');
  const [syncedUserId, setSyncedUserId] = useState<string | null>(null);
  const autoSyncAttempted = useRef(false);

  const sync = useCallback(async () => {
    if (!user) return;
    setBusy(true);
    setMessage('');
    try {
      if (!apiUrl) throw new Error('Configure o endereço da API para continuar.');
      const url = new URL(apiUrl);
      if (url.protocol !== 'https:' && !(__DEV__ && url.protocol === 'http:')) throw new Error('O endereço da API precisa usar HTTPS.');
      const token = await getAccessToken();
      if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
      const response = await fetch(`${apiUrl.replace(/\/$/, '')}/api/session`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error(response.status === 409 ? 'Sua conta ainda está sendo preparada. Tente novamente.' : 'Não foi possível conectar à sua conta. Tente novamente.');
      setSyncedUserId(user.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível conectar à sua conta.');
    } finally { setBusy(false); }
  }, [getAccessToken, user]);

  useEffect(() => {
    if (!user || syncedUserId === user.id || autoSyncAttempted.current) return;
    const timer = setTimeout(() => { autoSyncAttempted.current = true; void sync(); }, 0);
    return () => clearTimeout(timer);
  }, [user, syncedUserId, sync]);

  if (!isReady) return <View style={styles.page}><ActivityIndicator /><Text>Preparando sua conta...</Text></View>;
  if (user && syncedUserId === user.id) return <>{children}</>;

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Bem-vindo ao CotaGo</Text>
      <Text style={styles.text}>{user ? 'Estamos preparando sua conta de investimentos.' : 'Entre ou crie sua conta. Você receberá um código para confirmar seu acesso.'}</Text>
      {privyError ? <Text accessibilityRole="alert" style={styles.error}>Não foi possível conectar. Verifique sua internet e tente novamente.</Text> : null}
      {message ? <Text accessibilityRole="alert" style={styles.error}>{message}</Text> : null}
      {!user ? <>
        {smsEnabled ? <Button title={method === 'email' ? 'Usar telefone' : 'Usar e-mail'} disabled={busy} onPress={() => { setMethod(method === 'email' ? 'sms' : 'email'); setCodeSent(false); setCode(''); setMessage(''); }} /> : null}
        {method === 'email' ? <>
        <Text style={styles.label}>E-mail</Text>
        <TextInput accessibilityLabel="E-mail" style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" editable={!busy && !codeSent} />
        {codeSent ? <>
          <Text style={styles.label}>Código recebido por e-mail</Text>
          <TextInput accessibilityLabel="Código recebido por e-mail" style={styles.input} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" editable={!busy} />
          <Button title="Entrar" disabled={busy || !code.trim()} onPress={async () => {
            setBusy(true); setMessage('');
            try { const result = await loginWithCode({ email: email.trim(), code: code.trim() }); if (!result) throw new Error('Código não confirmado'); setCode(''); }
            catch { setMessage('Código inválido ou expirado. Tente novamente.'); }
            finally { setBusy(false); }
          }} />
          <Button title="Trocar e-mail" disabled={busy} onPress={() => { setCodeSent(false); setCode(''); setMessage(''); }} />
        </> : <Button title="Enviar código" disabled={busy || !email.trim()} onPress={async () => {
          setBusy(true); setMessage('');
          try {
            const result = await sendCode({ email: email.trim() });
            if (!result.success) throw new Error('Envio não confirmado');
            setCodeSent(true);
          }
          catch (error) { reportEmailAuthError(error); setMessage('Não foi possível enviar o código. Verifique sua conexão e tente novamente.'); }
          finally { setBusy(false); }
        }} />}
        </> : <SmsAuth enabled={smsEnabled} mode="auth" />}
        <PasskeyAuthActions disabled={busy} />
        <SocialAuth providers={socialProviders} mode="auth" />
        {(smsEnabled || socialProviders.length > 0) ? <Text style={styles.text}>Já possui uma conta? Entre pelo método usado antes e vincule os outros métodos nela.</Text> : null}
      </> : <>
        {busy ? <ActivityIndicator /> : <Button title="Tentar novamente" onPress={() => void sync()} />}
        <Button title="Sair" onPress={() => { setSyncedUserId(null); void logout(); }} />
      </>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'center', gap: 16, padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 28, fontWeight: '700', color: '#14213d' },
  text: { fontSize: 18, color: '#252b36' },
  label: { fontSize: 17, color: '#252b36' },
  input: { borderWidth: 1, borderColor: '#667085', borderRadius: 8, minHeight: 50, paddingHorizontal: 12, fontSize: 18, color: '#101828' },
  error: { color: '#a52727', fontSize: 16 },
});
