import { usePrivy } from '@privy-io/expo';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PasskeyLinkAction } from '@/components/passkey-actions';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, StatusMessage } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';

const passkeySymbol = { ios: 'faceid', android: 'fingerprint', web: 'fingerprint' } as const;

export default function HomeScreen() {
  const { logout, user } = usePrivy();
  const [deferredPasskey, setDeferredPasskey] = useState(false);
  const [linkedPasskeyUserId, setLinkedPasskeyUserId] = useState<string | null>(null);
  const hasPasskey = !!user && (user.linked_accounts.some((account) => account.type === 'passkey') || linkedPasskeyUserId === user.id);
  const offerPasskey = !hasPasskey && !deferredPasskey;

  return (
    <Screen hero>
      <View style={styles.intro}>
        <Text variant="eyebrow">CotaGo</Text>
        <Text variant="largeTitle" accessibilityRole="header">Olá! Boas-vindas ao CotaGo.</Text>
        <Text color="textSecondary">Gerencie suas opções de acesso e sua conta.</Text>
      </View>

      {user && linkedPasskeyUserId === user.id ? (
        <StatusMessage tone="success" role="alert">Chave de acesso vinculada à sua conta.</StatusMessage>
      ) : null}

      {offerPasskey ? (
        <Card>
          <CardHeader
            symbol={passkeySymbol}
            title="Quer criar uma chave de acesso?"
            description="Entre nas próximas vezes com o desbloqueio do aparelho, como digital, reconhecimento facial ou PIN. Seu aparelho vai mostrar as opções disponíveis. Você pode continuar usando seu e-mail."
          />
          <View style={styles.actions}>
            <PasskeyLinkAction onLinked={setLinkedPasskeyUserId} />
            <Button variant="plain" title="Agora não" onPress={() => setDeferredPasskey(true)} />
          </View>
        </Card>
      ) : null}

      {hasPasskey ? (
        <Card>
          <CardHeader symbol={{ ios: 'checkmark.shield.fill', android: 'verified_user', web: 'verified_user' }} title="Chave de acesso ativa" description="Você pode entrar usando o desbloqueio do aparelho." />
        </Card>
      ) : null}

      {!hasPasskey && deferredPasskey ? (
        <Button variant="secondary" symbol={passkeySymbol} title="Configurar chave de acesso" onPress={() => setDeferredPasskey(false)} />
      ) : null}

      <Button
        variant="destructive"
        symbol={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }}
        title="Sair da conta"
        onPress={() => void logout()}
      />

      <Text variant="footnote" align="center" style={styles.signature}>Um projeto Hacklab Glina</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: 10, paddingTop: 8, paddingBottom: 4 },
  actions: { gap: 4 },
  signature: { marginTop: 'auto' },
});
