import { usePrivy } from '@privy-io/expo';
import { useLinkWithPasskey, useLoginWithPasskey } from '@privy-io/expo/passkey';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { StatusMessage } from '@/components/ui/card';
import { Text } from '@/components/ui/text';

const passkeySymbol = { ios: 'faceid', android: 'fingerprint', web: 'fingerprint' } as const;

type ActionProps = { disabled?: boolean };
type LinkActionProps = ActionProps & { onLinked?: (userId: string) => void; hasPasskey?: boolean };

// Native errors may contain account data. Only classify fixed, known markers.
function passkeyFailure(error: unknown, action: 'criar' | 'entrar'): string {
  const markers = ['UserCancelled', 'Interrupted', 'NotConfigured', 'NotSupported', 'NoCredentials', 'SecurityError', 'NotAllowedError', 'invalid_native_app_id', 'invalid_client_id', 'invalid_origin', 'rate_limit'] as const;
  let marker: typeof markers[number] | undefined;
  let status: number | undefined;
  let current: unknown = error;
  for (let depth = 0; depth < 3 && current && typeof current === 'object'; depth++) {
    const value = current as { name?: unknown; message?: unknown; code?: unknown; status?: unknown; cause?: unknown };
    const fields = [value.name, value.message, value.code].filter((field): field is string => typeof field === 'string');
    marker ??= markers.find((item) => fields.some((field) => field.toLowerCase().includes(item.toLowerCase())));
    if (typeof value.status === 'number' && value.status >= 400 && value.status <= 599) status = value.status;
    current = value.cause;
  }
  if (__DEV__) console.warn('[Privy] Passkey:', action, marker ?? 'causa não identificada', status ? `HTTP ${status}` : '');
  if (marker === 'UserCancelled') return 'Operação cancelada. Você pode tentar novamente.';
  if (marker === 'NoCredentials') return 'Nenhuma chave encontrada. Entre com seu e-mail e crie uma chave de acesso nesta conta.';
  if (marker === 'NotSupported' || marker === 'NotConfigured') return 'Confira se o bloqueio de tela e o gerenciador de senhas estão configurados no aparelho. Você também pode usar seu e-mail.';
  return action === 'criar'
    ? 'Não foi possível criar a chave de acesso. Você pode continuar usando seu e-mail e tentar novamente.'
    : 'Não foi possível entrar com a chave de acesso. Você pode usar seu e-mail.';
}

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
    } catch (error) {
      setError(passkeyFailure(error, 'entrar'));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <View style={styles.group}>
      <Button variant="secondary" symbol={passkeySymbol} title="Entrar com chave de acesso" loadingTitle="Aguarde..." loading={busy} disabled={disabled || !!user} onPress={() => void submit()} />
      <Text variant="footnote" align="center">Já criou uma chave nesta conta? Use o desbloqueio do aparelho para entrar.</Text>
      {error ? <StatusMessage tone="danger" role="alert">{error}</StatusMessage> : null}
    </View>
  );
}

export function PasskeyLinkAction({ disabled, onLinked, hasPasskey }: LinkActionProps) {
  const relyingParty = configuredRelyingParty();
  if (!relyingParty || process.env.EXPO_OS === 'web') {
    return <Text variant="callout" color="textSecondary">A chave de acesso está indisponível neste ambiente. Continue usando seu e-mail.</Text>;
  }
  return <PasskeyLinkContent relyingParty={relyingParty} disabled={disabled} onLinked={onLinked} hasPasskey={hasPasskey} />;
}

function PasskeyLinkContent({ relyingParty, disabled, onLinked, hasPasskey }: LinkActionProps & { relyingParty: string }) {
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
      onLinked?.(result.id);
    } catch (error) {
      setError(true);
      setMessage(passkeyFailure(error, 'criar'));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (!user) return null;
  return (
    <View style={styles.group}>
      <Button variant={hasPasskey ? 'secondary' : 'primary'} symbol={passkeySymbol} title={hasPasskey ? 'Adicionar outra chave' : 'Criar chave de acesso'} loadingTitle="Aguarde..." loading={busy} disabled={disabled} onPress={() => void submit()} />
      {message ? <StatusMessage tone={error ? 'danger' : 'success'} role={error ? 'alert' : 'text'}>{message}</StatusMessage> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
});
