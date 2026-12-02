import { useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { ActivityTextInput as TextInput } from '../src/ui/activity-text-input';
import { Button, Card, FieldLabel, NavRow, Notice, PageHeader, Screen, TopBar, useInputProps, usePalette } from '../src/ui/kit';
import { useAccount } from '../src/vault/account-context';

export default function AccountScreen() {
  const { status, user, busy, error, message, signIn, signUp, signOut } = useAccount();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { c, s } = usePalette();
  const input = useInputProps();
  const authenticationDisabled = busy || !email || !password;
  const authenticate = (create: boolean) => {
    const accountPassword = password;
    setPassword('');
    void (create ? signUp(email, accountPassword) : signIn(email, accountPassword));
  };
  return <Screen header={<TopBar backLabel="Back to vault" onBack={() => router.replace('/')} />}>
    <PageHeader title="Account" description="Your account password is separate from your vault master password. Account sign-in cannot unlock or recover your vault." />
    {status === 'unconfigured' ? <Card><Text style={s.body}>Account setup is not available yet. You can keep using your local vault.</Text></Card> : status === 'starting' ? <ActivityIndicator color={c.progress} accessibilityLabel="Loading account" /> : user ? <>
      <Card>
        <View style={styles.identity}>
          <View style={[styles.avatar, { backgroundColor: c.accentSoft }]}><Text style={[styles.avatarText, { color: c.accentText }]}>{(user.email || '?')[0].toUpperCase()}</Text></View>
          <Text style={[s.body, styles.grow]}>Signed in as {user.email || 'your account'}</Text>
        </View>
      </Card>
      <Card title="Security">
        <NavRow disabled={busy} state={{ disabled: busy, busy }} title="Account authenticator" description="Set up or verify your authenticator app" onPress={() => router.push('/mfa')} />
        <NavRow disabled={busy} state={{ disabled: busy, busy }} title="Account devices" description="Review and sign out active sessions" onPress={() => router.push('/devices')} />
      </Card>
      <Button variant="dangerSubtle" disabled={busy} state={{ disabled: busy, busy }} title="Sign out and lock vault" onPress={() => { void signOut(); }} />
    </> : <Card title="Sign in" description="Sign in to sync your encrypted vault across devices.">
      <View style={styles.field}>
        <FieldLabel>Account email</FieldLabel>
        <TextInput {...input} accessibilityLabel="Account email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" maxLength={254} placeholder="Account email" />
      </View>
      <View style={styles.field}>
        <FieldLabel>Account password (not your master password)</FieldLabel>
        <TextInput {...input} accessibilityLabel="Account password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={1024} placeholder="Account password" />
      </View>
      <Button variant="primary" disabled={authenticationDisabled} state={{ disabled: authenticationDisabled, busy }} title="Sign in" label="Sign in to account" onPress={() => authenticate(false)} />
      <Button variant="primary" disabled={authenticationDisabled} state={{ disabled: authenticationDisabled, busy }} title="Create account" onPress={() => authenticate(true)} />
    </Card>}
    {error ? <View style={[styles.banner, { backgroundColor: c.errorSoft, borderLeftColor: c.error }]}><Text accessibilityRole="alert" style={s.body}>{error}</Text></View> : null}
    {message ? <Notice tone="success">{message}</Notice> : null}
    {busy ? <ActivityIndicator color={c.progress} accessibilityLabel="Updating account" /> : null}
  </Screen>;
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  grow: { flexShrink: 1, flexGrow: 1 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 18, fontWeight: '700' },
  banner: { borderRadius: 12, borderLeftWidth: 4, paddingHorizontal: 14, paddingVertical: 12 },
});
