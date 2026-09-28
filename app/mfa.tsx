import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Button, ScrollView, StyleSheet, Text, TextInput, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAccount } from '../src/vault/account-context';
import { useVaultSession } from '../src/vault/session-context';
import { enrollTotp, readTotpState, verifyTotp } from '../src/vault/account-mfa';

export default function MfaScreen() {
  const { user } = useAccount();
  const { snapshot } = useVaultSession();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [setup, setSetup] = useState<{ id: string; secret: string; expiresAt: number } | null>(null);
  const [verified, setVerified] = useState(false);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const generation = useRef(0);
  const pending = useRef(false);
  const owner = useRef(user?.id);
  owner.current = user?.id;
  const dark = useColorScheme() === 'dark';

  const run = async (operation: (ensure: () => void) => Promise<void>) => {
    if (!user || pending.current) return;
    pending.current = true;
    const current = generation.current;
    const ownerId = user.id;
    const ensure = () => {
      if (generation.current !== current || owner.current !== ownerId) throw new Error('MFA action cancelled.');
    };
    setBusy(true);
    setMessage(null);
    try { await operation(ensure); } catch (error) {
      if (generation.current === current) setMessage(error instanceof Error && error.message === 'Setup expired. Re-enter your account password and start setup again.' ? error.message : 'Unable to complete MFA. Check your account password or current code and retry when connected. Server verification limits apply.');
    } finally {
      if (generation.current === current) { pending.current = false; setBusy(false); }
    }
  };

  useEffect(() => {
    generation.current += 1;
    pending.current = false;
    setPassword(''); setCode(''); setSetup(null); setFactorId(null); setVerified(false);
    if (user) void run(async (ensure) => {
      const state = await readTotpState(user.id, ensure);
      ensure(); setFactorId(state.factorId); setVerified(state.verified);
    });
    return () => { generation.current += 1; };
  }, [user?.id, snapshot.status]);

  const enroll = () => {
    const secret = password;
    setPassword('');
    void run(async (ensure) => {
      if (!user?.email) throw new Error('Sign in with an account email before setup.');
      const result = await enrollTotp(user.id, user.email, secret, ensure);
      ensure(); setSetup(result); setVerified(false);
      setMessage('Add the setup key to your authenticator, then verify its current code within five minutes.');
    });
  };
  const verify = () => {
    const entered = code;
    setCode('');
    void run(async (ensure) => {
      if (setup && Date.now() >= setup.expiresAt) {
        setSetup(null);
        throw new Error('Setup expired. Re-enter your account password and start setup again.');
      }
      const id = setup?.id ?? factorId;
      if (!id || !user) return;
      await verifyTotp(user.id, id, entered, ensure);
      ensure(); setFactorId(id); setSetup(null); setVerified(true);
      setMessage('Account MFA verified. Encrypted sync is available; your local vault stays separate.');
    });
  };

  const text = [styles.text, dark && styles.darkText];
  return <SafeAreaView style={[styles.safe, dark && styles.dark]}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text accessibilityRole="header" style={[...text, styles.heading]}>Account authenticator</Text>
      <Text style={text}>Sync requires a verified authenticator code. Account and MFA recovery cannot recover your vault master password.</Text>
      {!user ? <Button title="Sign in to account" onPress={() => router.replace('/account')} /> : <>
        {verified ? <Text style={text}>MFA is verified for this account session.</Text> : null}
        {!factorId && !setup ? <>
          <Text style={text}>Confirm your account password to start setup. This replaces any incomplete, unverified setup.</Text>
          <TextInput accessibilityLabel="Account password for MFA setup" placeholder="Account password" placeholderTextColor={dark ? '#B8C7D3' : '#526777'} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={1024} style={[styles.input, dark && styles.darkInput]} />
          <Button title="Set up authenticator" disabled={busy || !password} onPress={enroll} />
        </> : null}
        {setup ? <><Text style={text}>Manually add this setup key to your authenticator app:</Text><Text selectable style={text}>{setup.secret}</Text></> : null}
        {(setup || factorId) && !verified ? <>
          <TextInput accessibilityLabel="Authenticator code" placeholder="Six-digit code" placeholderTextColor={dark ? '#B8C7D3' : '#526777'} value={code} onChangeText={(value) => setCode(value.replace(/\D/g, ''))} keyboardType="number-pad" secureTextEntry maxLength={6} style={[styles.input, dark && styles.darkInput]} />
          <Button title="Verify authenticator code" disabled={busy || code.length !== 6} onPress={verify} />
        </> : null}
        {verified ? <Button title="Open encrypted sync" onPress={() => router.replace('/sync')} /> : null}
      </>}
      {busy ? <ActivityIndicator accessibilityLabel="Updating account MFA" /> : null}
      {message ? <Text accessibilityRole="alert" style={text}>{message}</Text> : null}
      <Button title="Back to account" onPress={() => router.replace('/account')} />
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F2F7F8' }, dark: { backgroundColor: '#101C26' },
  content: { padding: 24, gap: 18 }, text: { color: '#173342', fontSize: 16 }, darkText: { color: '#E4EDF2' },
  heading: { fontSize: 26, fontWeight: '700' },
  input: { minHeight: 52, borderWidth: 1, borderColor: '#526777', borderRadius: 8, padding: 12, color: '#173342' },
  darkInput: { color: '#E4EDF2', borderColor: '#B8C7D3' },
});
