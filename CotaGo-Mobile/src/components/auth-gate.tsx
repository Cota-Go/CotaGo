import { useLoginWithEmail, usePrivy } from '@privy-io/expo';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Button, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SocialAuth } from '@/components/auth/alternate-auth';
import { socialProviders } from '@/components/auth/auth-config';
import { PasskeyAuthActions } from '@/components/passkey-actions';

const apiUrl = process.env.EXPO_PUBLIC_API_URL;
const TOKEN_TIMEOUT_MS = 15000;
const SYNC_TIMEOUT_MS = 75000;
class SyncError extends Error {}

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
  const [syncStage, setSyncStage] = useState<'session' | 'account' | null>(null);
  const [syncedUserId, setSyncedUserId] = useState<string | null>(null);
  const autoSyncAttempted = useRef(false);
  const activeSync = useRef<AbortController | null>(null);

  useEffect(() => () => {
    activeSync.current?.abort();
    activeSync.current = null;
  }, []);

  const sync = useCallback(async () => {
    if (!user || activeSync.current) return;
    const controller = new AbortController();
    activeSync.current = controller;
    setBusy(true);
    setMessage('');
    let stage: 'configuração' | 'sessão' | 'API' = 'configuração';
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!apiUrl) throw new SyncError('Configure o endereço da API para continuar.');
      let url: URL;
      try { url = new URL(apiUrl); }
      catch { throw new SyncError('O endereço da API é inválido. Confira a configuração do aplicativo.'); }
      if (url.protocol !== 'https:' && !(__DEV__ && url.protocol === 'http:')) throw new SyncError('O endereço da API precisa usar HTTPS.');
      const withTimeout = async <T,>(operation: Promise<T>, duration: number, message: string): Promise<T> => {
        const timeout = new Promise<never>((_, reject) => {
          timer = setTimeout(() => { timedOut = true; reject(new SyncError(message)); controller.abort(); }, duration);
        });
        try { return await Promise.race([operation, timeout]); }
        finally { if (timer) clearTimeout(timer); }
      };
      stage = 'sessão';
      setSyncStage('session');
      if (__DEV__) console.info('[CotaGo] Preparação da conta: obtendo sessão.');
      const token = await withTimeout(getAccessToken(), TOKEN_TIMEOUT_MS, 'Não foi possível recuperar sua sessão a tempo. Verifique sua conexão e tente novamente.');
      if (controller.signal.aborted) return;
      if (!token) throw new SyncError('Sua sessão expirou. Entre novamente.');
      stage = 'API';
      setSyncStage('account');
      if (__DEV__) console.info('[CotaGo] Preparação da conta: aguardando resposta da API.');
      const response = await withTimeout(fetch(`${apiUrl.replace(/\/$/, '')}/api/session`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}` }, signal: controller.signal,
      }), SYNC_TIMEOUT_MS, 'A preparação da conta demorou mais que o esperado. Verifique a conexão e tente novamente.');
      if (__DEV__) console.info(`[CotaGo] Preparação da conta: API respondeu HTTP ${response.status}.`);
      if (!response.ok) throw new SyncError(response.status === 409 ? 'Sua conta ainda está sendo preparada. Tente novamente.' : response.status === 401 ? 'Sua sessão não foi aceita. Saia e entre novamente.' : 'Não foi possível conectar à sua conta. Tente novamente.');
      if (activeSync.current === controller && !controller.signal.aborted) setSyncedUserId(user.id);
    } catch (error) {
      if (activeSync.current === controller) {
        if (__DEV__) console.warn(`[CotaGo] Preparação da conta: falha na etapa ${stage}${timedOut ? ' (tempo esgotado)' : ''}.`);
        setMessage(error instanceof SyncError ? error.message : 'Não foi possível conectar à sua conta. Verifique a conexão e tente novamente.');
      }
    } finally {
      if (timer) clearTimeout(timer);
      if (activeSync.current === controller) { activeSync.current = null; setSyncStage(null); setBusy(false); }
    }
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
      <Text style={styles.text}>{user ? (message ? 'Não foi possível preparar sua conta de investimentos.' : 'Estamos preparando sua conta de investimentos.') : 'Entre ou crie sua conta. Você receberá um código para confirmar seu acesso.'}</Text>
      {user && busy && syncStage ? <Text style={styles.text}>{syncStage === 'session' ? 'Verificando sua sessão...' : 'Conectando à sua conta. Isso pode levar alguns instantes...'}</Text> : null}
      {privyError ? <Text accessibilityRole="alert" style={styles.error}>Não foi possível conectar. Verifique sua internet e tente novamente.</Text> : null}
      {message ? <Text accessibilityRole="alert" style={styles.error}>{message}</Text> : null}
      {!user ? <>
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
        <PasskeyAuthActions disabled={busy} />
        <SocialAuth providers={socialProviders} mode="auth" />
        {socialProviders.length > 0 ? <Text style={styles.text}>Já possui uma conta? Entre pelo método usado antes e vincule os outros métodos nela.</Text> : null}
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
