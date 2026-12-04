import { usePrivy } from '@privy-io/expo';
import { KeyRound, LogOut, Mail, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PasskeyLinkAction } from '@/components/passkey-actions';
import { Button } from '@/components/ui/button';
import { Badge, Card, IconTile, SectionHeader, StatusMessage } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Avatar, useAccountEmail } from '@/components/wallet/parts';

/** Perfil: dados de acesso, chave de acesso (passkey) e saída da conta. */
export default function ProfileScreen() {
  const { logout, user } = usePrivy();
  const email = useAccountEmail();
  const [deferredPasskey, setDeferredPasskey] = useState(false);
  const [linkedPasskeyUserId, setLinkedPasskeyUserId] = useState<string | null>(null);
  const hasPasskey = !!user && (user.linked_accounts.some((account) => account.type === 'passkey') || linkedPasskeyUserId === user.id);
  const offerPasskey = !hasPasskey && !deferredPasskey;

  return (
    <Screen
      header={
        <View style={styles.header}>
          <Avatar size={64} />
          <View style={styles.headerText}>
            <Text variant="title" accessibilityRole="header">Perfil</Text>
            {email ? <Text variant="callout" color="inkMuted" selectable numberOfLines={1}>{email}</Text> : null}
          </View>
        </View>
      }>
      <View style={styles.block}>
        <SectionHeader title="Segurança" />
        <Card>
          <View style={styles.row}>
            <IconTile icon={hasPasskey ? ShieldCheck : Mail} dark={hasPasskey} />
            <View style={styles.grow}>
              <Text variant="bodyStrong">{hasPasskey ? 'Protegida com chave de acesso' : 'Acesso por e-mail'}</Text>
              <Text variant="callout" color="inkMuted">{hasPasskey ? 'Você pode entrar usando o desbloqueio do aparelho.' : 'Você recebe um código no e-mail a cada entrada.'}</Text>
            </View>
          </View>
          {hasPasskey ? <Badge tone="positive">Chave ativa</Badge> : null}
        </Card>

        {user && linkedPasskeyUserId === user.id ? (
          <StatusMessage tone="positive" role="alert">Chave de acesso vinculada à sua conta.</StatusMessage>
        ) : null}

        {offerPasskey ? (
          <Card warm>
            <View style={styles.row}>
              <IconTile icon={KeyRound} />
              <Text variant="bodyStrong" style={styles.grow}>Quer criar uma chave de acesso?</Text>
            </View>
            <Text variant="callout" color="inkMuted">Entre nas próximas vezes com o desbloqueio do aparelho, como digital, reconhecimento facial ou PIN. Seu aparelho vai mostrar as opções disponíveis. Você pode continuar usando seu e-mail.</Text>
            <View style={styles.actions}>
              <PasskeyLinkAction onLinked={setLinkedPasskeyUserId} />
              <Button variant="link" size="compact" title="Agora não" onPress={() => setDeferredPasskey(true)} />
            </View>
          </Card>
        ) : null}

        {!hasPasskey && deferredPasskey ? (
          <Button variant="secondary" icon={KeyRound} title="Configurar chave de acesso" onPress={() => setDeferredPasskey(false)} />
        ) : null}
      </View>

      <StatusMessage tone="info">A CotaGo nunca pede sua senha ou código por telefone, e-mail ou WhatsApp.</StatusMessage>

      <Button variant="danger" icon={LogOut} title="Sair da conta" onPress={() => void logout()} />

      <Text variant="caption" align="center" style={styles.signature}>Um projeto Hacklab Glina</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  headerText: { flex: 1, gap: 4 },
  block: { gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  grow: { flex: 1, gap: 4 },
  actions: { gap: 4 },
  signature: { marginTop: 'auto' },
});
