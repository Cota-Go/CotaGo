import { usePrivy } from '@privy-io/expo';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PasskeyLinkAction } from '@/components/passkey-actions';

export default function HomeScreen() {
  const { logout, user } = usePrivy();
  const [deferredPasskey, setDeferredPasskey] = useState(false);
  const [linkedPasskeyUserId, setLinkedPasskeyUserId] = useState<string | null>(null);
  const hasPasskey = !!user && (user.linked_accounts.some((account) => account.type === 'passkey') || linkedPasskeyUserId === user.id);
  const offerPasskey = !hasPasskey && !deferredPasskey;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <View style={styles.intro}>
        <Text style={styles.eyebrow}>CotaGo</Text>
        <Text accessibilityRole="header" style={styles.title}>Olá! Boas-vindas ao CotaGo.</Text>
        <Text style={styles.text}>Gerencie suas opções de acesso e sua conta.</Text>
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

      {hasPasskey ? <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.cardTitle}>Chave de acesso ativa</Text>
        <Text style={styles.text}>Você pode entrar usando o desbloqueio do aparelho.</Text>
      </View> : null}
      {!hasPasskey && deferredPasskey ? <Pressable accessibilityRole="button" onPress={() => setDeferredPasskey(false)} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
        <Text style={styles.secondaryButtonText}>Configurar chave de acesso</Text>
      </Pressable> : null}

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
  logoutButton: { alignItems: 'center', justifyContent: 'center', minHeight: 50, padding: 12 },
  logoutButtonText: { color: '#344054', fontSize: 17, fontWeight: '600', textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
