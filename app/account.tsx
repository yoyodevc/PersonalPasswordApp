import { useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { ActivityTextInput as TextInput } from '../src/ui/activity-text-input';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../src/ui/theme';
import { useAccount } from '../src/vault/account-context';

export default function AccountScreen() {
  const { status, user, busy, error, message, signIn, signUp, signOut } = useAccount();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [focusedButton, setFocusedButton] = useState<string | null>(null);
  const focusProps = (id: string, disabled = false) => ({
    focusable: !disabled,
    onFocus: () => setFocusedButton(id),
    onBlur: () => setFocusedButton(null),
    style: [styles.button, disabled && styles.disabledButton, !disabled && focusedButton === id && styles.focusedButton],
  });
  const dark = useColorScheme() === 'dark';
  const textStyle = [styles.text, dark && styles.darkText];
  const authenticationDisabled = busy || !email || !password;
  const authenticate = (create: boolean) => {
    const accountPassword = password;
    setPassword('');
    void (create ? signUp(email, accountPassword) : signIn(email, accountPassword));
  };
  return <SafeAreaView style={[styles.screen, dark && styles.darkScreen]}>
    <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text accessibilityRole="header" style={[textStyle, styles.heading]}>Account</Text>
      <Text style={textStyle}>Your account password is separate from your vault master password. Account sign-in cannot unlock or recover your vault.</Text>
      {status === 'unconfigured' ? <Text style={textStyle}>Account setup is not available yet. You can keep using your local vault.</Text> : status === 'starting' ? <ActivityIndicator color={dark ? theme.dark.progress : theme.light.progress} accessibilityLabel="Loading account" /> : user ? <View style={styles.section}>
        <Text style={textStyle}>Signed in as {user.email || 'your account'}</Text>
        <Pressable disabled={busy} accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} {...focusProps('mfa', busy)} onPress={() => router.push('/mfa')}><Text style={styles.buttonText}>Account authenticator</Text></Pressable>
        <Pressable disabled={busy} accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} {...focusProps('devices', busy)} onPress={() => router.push('/devices')}><Text style={styles.buttonText}>Account devices</Text></Pressable>
        <Pressable disabled={busy} accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} {...focusProps('sign-out', busy)} onPress={() => { void signOut(); }}><Text style={styles.buttonText}>Sign out and lock vault</Text></Pressable>
      </View> : <View style={styles.section}>
        <Text style={textStyle}>Account email</Text>
        <TextInput accessibilityLabel="Account email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" maxLength={254} placeholder="Account email" placeholderTextColor={dark ? theme.dark.border : theme.light.border} style={[styles.input, dark && styles.darkInput]} />
        <Text style={textStyle}>Account password (not your master password)</Text>
        <TextInput accessibilityLabel="Account password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={1024} placeholder="Account password (not your master password)" placeholderTextColor={dark ? theme.dark.border : theme.light.border} style={[styles.input, dark && styles.darkInput]} />
        <Pressable disabled={authenticationDisabled} accessibilityRole="button" accessibilityState={{ disabled: authenticationDisabled, busy }} accessibilityLabel="Sign in to account" {...focusProps('sign-in', authenticationDisabled)} onPress={() => authenticate(false)}><Text style={styles.buttonText}>Sign in</Text></Pressable>
        <Pressable disabled={authenticationDisabled} accessibilityRole="button" accessibilityState={{ disabled: authenticationDisabled, busy }} accessibilityLabel="Create account" {...focusProps('sign-up', authenticationDisabled)} onPress={() => authenticate(true)}><Text style={styles.buttonText}>Create account</Text></Pressable>
      </View>}
      {error ? <Text accessibilityRole="alert" style={textStyle}>{error}</Text> : null}
      {message ? <Text style={textStyle}>{message}</Text> : null}
      {busy ? <ActivityIndicator color={dark ? theme.dark.progress : theme.light.progress} accessibilityLabel="Updating account" /> : null}
      <Pressable accessibilityRole="button" {...focusProps('back')} onPress={() => router.replace('/')}><Text style={styles.buttonText}>Back to vault</Text></Pressable>
    </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  screen: { flex: 1, backgroundColor: theme.light.background },
  darkScreen: { backgroundColor: theme.dark.background },
  content: { padding: 24, gap: 16 },
  section: { gap: 12 },
  text: { color: theme.light.text, fontSize: 16 },
  darkText: { color: theme.dark.text },
  heading: { fontSize: 28, fontWeight: '700' },
  input: { minHeight: 52, fontSize: 16, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: theme.light.border, color: theme.light.text },
  darkInput: { color: theme.dark.text, borderColor: theme.dark.border, backgroundColor: theme.dark.input },
  button: { minHeight: 48, padding: 12, justifyContent: 'center', backgroundColor: theme.primary, borderRadius: 10, borderWidth: 2, borderColor: 'transparent' },
  focusedButton: { borderColor: theme.onPrimary },
  disabledButton: { backgroundColor: theme.disabled },
  buttonText: { color: theme.onPrimary, fontSize: 16, fontWeight: '700' },
});
