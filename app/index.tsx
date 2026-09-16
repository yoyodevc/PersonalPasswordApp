import { useState, type ReactNode } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Button, StyleSheet, Text, TextInput, View } from 'react-native';

import { useVaultSession } from '../src/vault/session-context';

export default function VaultScreen() {
  const { snapshot, busy, error, create, unlock, lock } = useVaultSession();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');

  if (snapshot.status === 'starting') return <Loading />;
  if (snapshot.status === 'no-vault') {
    return (
      <CredentialShell title="Create your vault" subtitle="No recovery backdoor. Keep master password safe.">
        <PasswordInput label="Master password" value={password} onChangeText={setPassword} />
        <PasswordInput label="Confirm password" value={confirmation} onChangeText={setConfirmation} />
        <Action busy={busy} title="Create vault" onPress={() => {
          void create(password, confirmation).finally(() => { setPassword(''); setConfirmation(''); });
        }} />
        <Message error={error} />
      </CredentialShell>
    );
  }
  if (snapshot.status === 'locked') {
    return (
      <CredentialShell title="Vault locked" subtitle="Enter master password to open saved logins.">
        <PasswordInput label="Master password" value={password} onChangeText={setPassword} />
        <Action busy={busy} title="Unlock" onPress={() => {
          void unlock(password).finally(() => setPassword(''));
        }} />
        <Message error={error} />
      </CredentialShell>
    );
  }
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Vault unlocked</Text>
      <Text style={styles.subtitle}>No saved logins yet.</Text>
      <Button title="Lock vault" onPress={lock} />
      <StatusBar style="dark" />
    </View>
  );
}

function Loading() {
  return <View style={styles.screen}><ActivityIndicator accessibilityLabel="Loading vault" /></View>;
}

function CredentialShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      <View style={styles.form}>{children}</View>
      <StatusBar style="dark" />
    </View>
  );
}

function PasswordInput({ label, value, onChangeText }: { label: string; value: string; onChangeText(value: string): void }) {
  return (
    <TextInput
      accessibilityLabel={label}
      autoCapitalize="none"
      autoCorrect={false}
      placeholder={label}
      secureTextEntry
      style={styles.input}
      value={value}
      onChangeText={onChangeText}
    />
  );
}

function Action({ busy, title, onPress }: { busy: boolean; title: string; onPress(): void }) {
  return busy ? <ActivityIndicator accessibilityLabel="Working" /> : <Button title={title} onPress={onPress} />;
}

function Message({ error }: { error: string | null }) {
  return error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7FA', justifyContent: 'center', padding: 24 },
  title: { color: '#102A43', fontSize: 28, fontWeight: '700', textAlign: 'center' },
  subtitle: { color: '#486581', fontSize: 16, lineHeight: 24, marginTop: 12, textAlign: 'center' },
  form: { gap: 16, marginTop: 32 },
  input: { backgroundColor: '#FFFFFF', borderColor: '#BCCCDC', borderRadius: 8, borderWidth: 1, minHeight: 48, paddingHorizontal: 14 },
  error: { color: '#BA2525', textAlign: 'center' },
});
