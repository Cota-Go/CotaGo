import { useLoginWithEmail, usePrivy } from '@privy-io/expo';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SocialAuth } from '@/components/auth/alternate-auth';
import { socialProviders } from '@/components/auth/auth-config';
import { PasskeyAuthActions } from '@/components/passkey-actions';
import { Button } from '@/components/ui/button';
import { Card, Chip, FeatureCard, StatusMessage } from '@/components/ui/card';
import { gradient } from '@/components/ui/gradient';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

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
  const theme = useTheme();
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

  if (!isReady) return <LoadingScreen />;
  if (user && syncedUserId === user.id) return <>{children}</>;

  async function submitEmail() {
    setBusy(true); setMessage('');
    try {
      const result = await sendCode({ email: email.trim() });
      if (!result.success) throw new Error('Envio não confirmado');
      setCodeSent(true);
    }
    catch (error) { reportEmailAuthError(error); setMessage('Não foi possível enviar o código. Verifique sua conexão e tente novamente.'); }
    finally { setBusy(false); }
  }

  async function submitCode() {
    setBusy(true); setMessage('');
    try { const result = await loginWithCode({ email: email.trim(), code: code.trim() }); if (!result) throw new Error('Código não confirmado'); setCode(''); }
    catch { setMessage('Código inválido ou expirado. Tente novamente.'); }
    finally { setBusy(false); }
  }

  // Ações principais flutuam em Liquid Glass no rodapé, ao alcance do polegar.
  const actions = !user ? (
    codeSent ? <>
      <Button material="glass" title="Entrar" loadingTitle="Entrando…" loading={busy} disabled={!code.trim()} onPress={() => void submitCode()} />
      <Button material="glass" variant="secondary" title="Trocar e-mail" disabled={busy} onPress={() => { setCodeSent(false); setCode(''); setMessage(''); }} />
    </> : (
      <Button material="glass" title="Enviar código" loadingTitle="Enviando código…" loading={busy} disabled={!email.trim()} onPress={() => void submitEmail()} />
    )
  ) : <>
    <Button material="glass" title="Tentar novamente" loadingTitle="Conectando…" loading={busy} onPress={() => void sync()} />
    <Button material="glass" variant="secondary" title="Sair" onPress={() => { setSyncedUserId(null); void logout(); }} />
  </>;

  return (
    <Screen hero actions={actions}>
      <FeatureCard style={styles.intro}>
        <View style={styles.brandRow}>
          <View style={[styles.logo, gradient(theme.accentGradient, theme.tint)]}>
            <SymbolView name={{ ios: 'chart.line.uptrend.xyaxis', android: 'trending_up', web: 'trending_up' }} size={20} tintColor="#FFFFFF" weight="bold" />
          </View>
          <Text variant="headline" style={{ color: theme.featureText }}>CotaGo</Text>
          <View style={styles.brandSpacer} />
          <Chip tone="feature">Demo</Chip>
        </View>
        <Text variant="largeTitle" accessibilityRole="header" style={{ color: theme.featureText }}>Bem-vindo ao CotaGo</Text>
        <Text style={{ color: theme.featureTextSecondary }}>{user ? (message ? 'Não foi possível preparar sua conta de investimentos.' : 'Estamos preparando sua conta de investimentos.') : 'Entre ou crie sua conta. Você receberá um código para confirmar seu acesso.'}</Text>
      </FeatureCard>

      {user && busy && syncStage ? <StatusMessage>{syncStage === 'session' ? 'Verificando sua sessão...' : 'Conectando à sua conta. Isso pode levar alguns instantes...'}</StatusMessage> : null}
      {privyError ? <StatusMessage tone="danger" role="alert">Não foi possível conectar. Verifique sua internet e tente novamente.</StatusMessage> : null}
      {message ? <StatusMessage tone="danger" role="alert">{message}</StatusMessage> : null}

      {!user ? <>
        <Card>
          <TextField label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" editable={!busy && !codeSent} />
          {codeSent ? (
            <TextField label="Código recebido por e-mail" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" editable={!busy} autoFocus />
          ) : null}
        </Card>
        <PasskeyAuthActions disabled={busy} />
        <SocialAuth providers={socialProviders} mode="auth" />
        {socialProviders.length > 0 ? <Text variant="footnote">Já possui uma conta? Entre pelo método usado antes e vincule os outros métodos nela.</Text> : null}
      </> : null}

      <Text variant="footnote" align="center" style={styles.signature}>Um projeto Hacklab Glina</Text>
    </Screen>
  );
}

function LoadingScreen() {
  const theme = useTheme();
  return (
    <View style={[styles.loading, { backgroundColor: theme.background }]}>
      <ActivityIndicator color={theme.tint} size="large" />
      <Text color="textSecondary">Preparando sua conta...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { gap: 14, marginTop: Spacing.four },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: Spacing.three },
  brandSpacer: { flex: 1 },
  logo: { width: 36, height: 36, borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  signature: { marginTop: 'auto', paddingTop: Spacing.four },
});
