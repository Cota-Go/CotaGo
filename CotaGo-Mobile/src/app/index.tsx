import { usePrivy } from '@privy-io/expo';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SocialAuth } from '@/components/auth/alternate-auth';
import { socialProviders } from '@/components/auth/auth-config';
import { PasskeyLinkAction } from '@/components/passkey-actions';

export default function HomeScreen() {
  const { logout, user } = usePrivy();
  const [managingAccess, setManagingAccess] = useState(false);
  const [deferredPasskey, setDeferredPasskey] = useState(false);
  const [linkedPasskeyUserId, setLinkedPasskeyUserId] = useState<string | null>(null);
  const hasPasskey = !!user && (user.linked_accounts.some((account) => account.type === 'passkey') || linkedPasskeyUserId === user.id);
  const offerPasskey = !hasPasskey && !deferredPasskey;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <View style={styles.intro}>
        <Text style={styles.eyebrow}>CotaGo</Text>
        <Text accessibilityRole="header" style={styles.title}>Olá! Boas-vindas ao CotaGo.</Text>
        <Text style={styles.text}>Sua conta está pronta. Em breve, você poderá consultar seus investimentos aqui.</Text>
      </View>

      {user && linkedPasskeyUserId === user.id ? (
        <Text accessibilityRole="alert" style={styles.text}>Chave de acesso vinculada à sua conta.</Text>
      ) : null}

      {offerPasskey ? (
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.cardTitle}>Quer criar uma chave de acesso?</Text>
          <Text style={styles.text}>
            Entre nas próximas vezes com o desbloqueio do aparelho, como digital, reconhecimento facial ou PIN.
            Seu aparelho vai mostrar as opções disponíveis. Você pode continuar usando seu e-mail.
          </Text>
          <PasskeyLinkAction onLinked={setLinkedPasskeyUserId} />
          <Pressable
            accessibilityRole="button"
            onPress={() => setDeferredPasskey(true)}
            style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
            <Text style={styles.secondaryButtonText}>Agora não</Text>
          </Pressable>
        </View>
      ) : null}

      {!offerPasskey || socialProviders.length > 0 ? <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.cardTitle}>Outras opções de acesso</Text>
        <Text style={styles.text}>Vincule outro acesso à mesma conta e carteira.</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: managingAccess }}
          onPress={() => setManagingAccess((current) => !current)}
          style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
          <Text style={styles.secondaryButtonText}>
            {managingAccess ? 'Fechar opções de acesso' : 'Gerenciar opções de acesso'}
          </Text>
        </Pressable>
        {managingAccess ? (
          <View style={styles.accessOptions}>
            {!offerPasskey ? <>
              <Text style={styles.text}>{hasPasskey ? 'Sua conta já possui uma chave de acesso. Se precisar, você pode adicionar outra.' : 'Crie uma chave de acesso para usar o desbloqueio do aparelho.'}</Text>
              <PasskeyLinkAction hasPasskey={hasPasskey} onLinked={setLinkedPasskeyUserId} />
            </> : null}
            <SocialAuth providers={socialProviders} mode="link" />
          </View>
        ) : null}
      </View> : null}

      <Pressable
        accessibilityRole="button"
        onPress={() => void logout()}
        style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
        <Text style={styles.logoutButtonText}>Sair da conta</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, gap: 20, paddingHorizontal: 20, paddingVertical: 28, backgroundColor: '#f4f7fb' },
  intro: { gap: 10 },
  eyebrow: { color: '#2251a3', fontSize: 17, fontWeight: '700' },
  title: { color: '#14213d', fontSize: 28, fontWeight: '700' },
  text: { color: '#344054', fontSize: 17, lineHeight: 25 },
  card: { gap: 14, padding: 20, borderWidth: 1, borderColor: '#d9e3f0', borderRadius: 16, backgroundColor: '#fff' },
  cardTitle: { color: '#14213d', fontSize: 20, fontWeight: '700' },
  secondaryButton: { alignItems: 'center', justifyContent: 'center', minHeight: 50, borderWidth: 1, borderColor: '#2251a3', borderRadius: 8, padding: 12 },
  secondaryButtonText: { color: '#1d458c', fontSize: 16, fontWeight: '700', textAlign: 'center' },
  accessOptions: { gap: 16, paddingTop: 6 },
  logoutButton: { alignItems: 'center', justifyContent: 'center', minHeight: 50, padding: 12 },
  logoutButtonText: { color: '#344054', fontSize: 17, fontWeight: '600', textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
