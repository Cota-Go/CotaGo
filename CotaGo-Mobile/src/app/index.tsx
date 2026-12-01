import { usePrivy } from '@privy-io/expo';
import { useState } from 'react';
import { Button, ScrollView, StyleSheet, Text } from 'react-native';
import { EmailLink, SmsAuth, SocialAuth } from '@/components/auth/alternate-auth';
import { smsEnabled, socialProviders } from '@/components/auth/auth-config';
import { PasskeyLinkAction } from '@/components/passkey-actions';

export default function HomeScreen() {
  const { logout } = usePrivy();
  const [managingAccess, setManagingAccess] = useState(false);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.title}>Olá! Bem-vindo ao CotaGo.</Text>
      <Text style={styles.text}>Sua conta está pronta. Em breve você poderá consultar seus investimentos aqui.</Text>
      <Button title={managingAccess ? 'Fechar opções de acesso' : 'Gerenciar opções de acesso'} onPress={() => setManagingAccess(!managingAccess)} />
      {managingAccess ? <>
        <Text style={styles.text}>Vincule outros acessos aqui para continuar usando esta mesma conta e carteira.</Text>
        <PasskeyLinkAction />
        <EmailLink />
        <SmsAuth enabled={smsEnabled} mode="link" />
        <SocialAuth providers={socialProviders} mode="link" />
      </> : null}
      <Button title="Sair da conta" onPress={() => void logout()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'center', gap: 20, padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 28, fontWeight: '700', color: '#14213d' },
  text: { fontSize: 18, color: '#252b36' },
});
