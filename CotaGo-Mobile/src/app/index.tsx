import { usePrivy } from '@privy-io/expo';
import { Button, ScrollView, StyleSheet, Text } from 'react-native';

export default function HomeScreen() {
  const { logout } = usePrivy();
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.title}>Olá! Bem-vindo ao CotaGo.</Text>
      <Text style={styles.text}>Sua conta está pronta. Em breve você poderá consultar seus investimentos aqui.</Text>
      <Button title="Sair da conta" onPress={() => void logout()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'center', gap: 20, padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 28, fontWeight: '700', color: '#14213d' },
  text: { fontSize: 18, color: '#252b36' },
});
