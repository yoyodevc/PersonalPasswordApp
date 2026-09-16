import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

export default function LockedShell() {
  return (
    <View style={styles.screen}>
      <View style={styles.brand} accessible accessibilityLabel="Personal Password">
        <Text style={styles.brandText}>PP</Text>
      </View>
      <Text style={styles.title}>Your vault is locked</Text>
      <Text style={styles.subtitle}>
        Unlock with your master password to access your saved logins.
      </Text>
      <View style={styles.statusCard} accessible accessibilityRole="summary">
        <Text style={styles.cardTitle}>No vault is open</Text>
        <Text style={styles.cardBody}>
          Your credentials stay protected until the vault is unlocked.
        </Text>
      </View>
      <StatusBar style="dark" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F5F7FA',
    justifyContent: 'center',
    padding: 24,
  },
  brand: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#183B56',
    borderRadius: 16,
    height: 64,
    justifyContent: 'center',
    marginBottom: 24,
    width: 64,
  },
  brandText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    color: '#102A43',
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    color: '#486581',
    fontSize: 16,
    lineHeight: 24,
    marginTop: 12,
    textAlign: 'center',
  },
  statusCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D9E2EC',
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 32,
    padding: 20,
  },
  cardTitle: {
    color: '#243B53',
    fontSize: 16,
    fontWeight: '600',
  },
  cardBody: {
    color: '#627D98',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
  },
});
