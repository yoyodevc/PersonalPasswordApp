import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { ActivityTextInput as TextInput } from '../src/ui/activity-text-input';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../src/ui/theme';
import { router } from 'expo-router';
import { useAccount } from '../src/vault/account-context';
import { useVaultSession } from '../src/vault/session-context';
import { listDeviceSessions, revokeDeviceSessions, type DeviceSession } from '../src/vault/account-devices';
import { readTotpState } from '../src/vault/account-mfa';
import { SnapshotMfaError, SnapshotSessionRevokedError } from '../src/vault/snapshot-api';

export default function DevicesScreen() {
  const account = useAccount();
  const vault = useVaultSession();
  const dark = useColorScheme() === 'dark';
  const [listing, setListing] = useState<{ owner: string; devices: DeviceSession[] } | null>(null);
  const devices = listing?.owner === account.user?.id ? listing?.devices ?? null : null;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [factors, setFactors] = useState<{ id: string; name: string }[]>([]);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [focusedButton, setFocusedButton] = useState<string | null>(null);
  const focusProps = (id: string, disabled = false) => ({
    focusable: !disabled,
    onFocus: () => setFocusedButton(id),
    onBlur: () => setFocusedButton(null),
    style: [styles.button, disabled && styles.disabledButton, !disabled && focusedButton === id && styles.focusedButton],
  });
  const generation = useRef(0);
  const request = useRef<AbortController | null>(null);
  const live = useRef({ owner: account.user?.id, status: vault.snapshot.status });
  live.current = { owner: account.user?.id, status: vault.snapshot.status };
  useEffect(() => {
    setListing(null);
    setMessage(null);
    setBusy(false);
    setPassword('');
    setCode('');
    setFactors([]);
    setFactorId(null);
    return () => { generation.current += 1; request.current?.abort(); };
  }, [account.user?.id, vault.snapshot.status]);

  const load = async () => {
    const owner = account.user?.id;
    if (!owner || vault.snapshot.status !== 'unlocked') return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const current = ++generation.current;
    const ensure = () => {
      if (controller.signal.aborted || current !== generation.current || live.current.owner !== owner || live.current.status !== 'unlocked') throw new Error('Device request cancelled.');
    };
    const timeout = setTimeout(() => controller.abort(), 15000);
    setBusy(true);
    setListing(null);
    setMessage(null);
    try {
      const result = await listDeviceSessions(owner, controller.signal, ensure);
      const mfa = await readTotpState(owner, ensure);
      ensure();
      setListing({ owner, devices: result });
      setFactors(mfa.factors);
      setFactorId(mfa.factorId);
    } catch (error) {
      if (current !== generation.current || live.current.owner !== owner || live.current.status !== 'unlocked') return;
      if (error instanceof SnapshotSessionRevokedError) {
        vault.lock();
        void account.signOut();
      } else if (error instanceof SnapshotMfaError) {
        setMessage('Complete account MFA before viewing devices. Open Account authenticator to verify your current code.');
      } else {
        setMessage('Unable to load account devices. Retry when connected.');
      }
    } finally {
      clearTimeout(timeout);
      if (current === generation.current) setBusy(false);
    }
  };

  const confirmRevoke = (target: DeviceSession | null) => {
    const owner = account.user?.id;
    const email = account.user?.email;
    if (!owner || !email || !factorId || !password || !/^\d{6}$/.test(code) || busy || !devices) return;
    const current = generation.current;
    const credentials = { password, code, factorId };
    setPassword('');
    setCode('');
    Alert.alert(target ? `Sign out ${target.label}?` : 'Sign out other sessions?',
      target?.current ? 'This signs out this device and locks its vault. Encrypted vault copies remain on each device.' : 'Selected account sessions will lose sync access. Encrypted vault copies remain on each device.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: () => {
          if (current !== generation.current || live.current.owner !== owner || live.current.status !== 'unlocked') return;
          request.current?.abort();
          const controller = new AbortController();
          request.current = controller;
          const active = ++generation.current;
          const ensure = () => {
            if (controller.signal.aborted || active !== generation.current || live.current.owner !== owner || live.current.status !== 'unlocked') throw new Error('Device request cancelled.');
          };
          const timeout = setTimeout(() => controller.abort(), 15000);
          setBusy(true);
          setMessage(null);
          void revokeDeviceSessions(owner, email, credentials.password, credentials.code, credentials.factorId, target, controller.signal, ensure, () => { vault.lock(); void account.signOut(); })
            .then(() => {
              ensure();
              setMessage(target ? 'Selected session signed out. Load devices to check the current list.' : 'Other sessions signed out. Load devices to check the current list.');
            })
            .catch((error) => {
              if (active !== generation.current || live.current.owner !== owner || live.current.status !== 'unlocked') return;
              if (error instanceof SnapshotSessionRevokedError) { vault.lock(); void account.signOut(); }
              else setMessage('Device sign-out could not be confirmed. Check your account password and current authenticator code, then reload devices before retrying.');
            })
            .finally(() => {
              clearTimeout(timeout);
              if (active === generation.current) { setListing(null); setBusy(false); }
            });
        } },
      ]);
  };

  const textStyle = [styles.text, dark && styles.darkText];
  const working = busy || account.busy;
  const revocationDisabled = working || !password || !/^\d{6}$/.test(code) || !factorId;
  return <SafeAreaView style={[styles.screen, dark && styles.darkScreen]}>
    <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text accessibilityRole="header" style={[textStyle, styles.heading]}>Account devices</Text>
      {!account.user ? <Text style={textStyle}>Sign in to your account to view its devices.</Text> : vault.snapshot.status !== 'unlocked' ? <Text style={textStyle}>Unlock your vault to view account devices.</Text> : <>
        <Text style={textStyle}>These are your active account sessions. Last activity reflects sign-in or token refresh, and may not show the last time a device was used.</Text>
        <Text style={textStyle}>Signing out does not erase encrypted vault copies stored on a device.</Text>
        <Pressable disabled={working} accessibilityRole="button" accessibilityState={{ disabled: working, busy: working }} accessibilityLabel="Load account devices" {...focusProps('load', working)} onPress={() => { void load(); }}><Text style={styles.buttonText}>{devices ? 'Refresh devices' : 'Load devices'}</Text></Pressable>
        {busy ? <ActivityIndicator color={dark ? theme.dark.progress : theme.light.progress} accessibilityLabel="Loading devices" /> : null}
        {devices?.length === 0 ? <Text style={textStyle}>No active account sessions found.</Text> : null}
        {devices?.map((device) => <View key={device.id} style={styles.section}>
          <Text style={textStyle}>{device.label}{device.current ? ' · Current session' : ''}</Text>
          <Text style={textStyle}>Last activity: {device.lastActivity ? new Date(device.lastActivity).toLocaleString() : 'Unavailable'}</Text>
          <Pressable disabled={revocationDisabled} accessibilityRole="button" accessibilityState={{ disabled: revocationDisabled, busy: working }} accessibilityLabel={device.current ? 'Sign out this device' : `Sign out ${device.label} session`} testID={`revoke-session-${device.id}`} {...focusProps(`session-${device.id}`, revocationDisabled)} onPress={() => confirmRevoke(device)}><Text style={styles.buttonText}>{device.current ? 'Sign out this device' : 'Sign out session'}</Text></Pressable>
        </View>)}
        {devices ? <View style={styles.section}>
          <Text style={textStyle}>To sign out devices, confirm your account password and current authenticator code. These checks must complete within five minutes.</Text>
          {factors.length > 1 ? factors.map((factor) => <Pressable key={factor.id} disabled={busy} accessibilityRole="button" accessibilityState={{ selected: factor.id === factorId, disabled: busy, busy }} {...focusProps(`factor-${factor.id}`, busy)} onPress={() => { setFactorId(factor.id); setPassword(''); setCode(''); }}><Text style={styles.buttonText}>{factor.name || 'Account authenticator'}{factor.id === factorId ? ' · Selected' : ''}</Text></Pressable>) : null}
          <Text style={textStyle}>Account password</Text>
          <TextInput accessibilityLabel="Device action account password" value={password} onChangeText={setPassword} editable={!busy} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={1024} placeholder="Account password" placeholderTextColor={dark ? theme.dark.border : theme.light.border} style={[styles.input, dark && styles.darkInput]} />
          <Text style={textStyle}>Current authenticator code</Text>
          <TextInput accessibilityLabel="Device action authenticator code" value={code} onChangeText={setCode} editable={!busy} secureTextEntry keyboardType="number-pad" autoCorrect={false} maxLength={6} placeholder="Current authenticator code" placeholderTextColor={dark ? theme.dark.border : theme.light.border} style={[styles.input, dark && styles.darkInput]} />
          <Pressable disabled={revocationDisabled} accessibilityRole="button" accessibilityState={{ disabled: revocationDisabled, busy: working }} accessibilityLabel="Sign out other account sessions" {...focusProps('others', revocationDisabled)} onPress={() => confirmRevoke(null)}><Text style={styles.buttonText}>Sign out other sessions</Text></Pressable>
        </View> : null}
        <Pressable disabled={working} accessibilityRole="button" accessibilityState={{ disabled: working, busy: working }} {...focusProps('mfa', working)} onPress={() => router.push('/mfa')}><Text style={styles.buttonText}>Account authenticator</Text></Pressable>
      </>}
      {message ? <Text accessibilityRole="alert" style={textStyle}>{message}</Text> : null}
      <Pressable accessibilityRole="button" {...focusProps('back')} onPress={() => router.replace('/account')}><Text style={styles.buttonText}>Back to account</Text></Pressable>
    </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  screen: { flex: 1, backgroundColor: theme.light.background },
  darkScreen: { backgroundColor: theme.dark.background },
  content: { padding: 24, gap: 16 },
  section: { gap: 8, paddingVertical: 8 },
  text: { color: theme.light.text, fontSize: 16 },
  darkText: { color: theme.dark.text },
  heading: { fontSize: 28, fontWeight: '700' },
  input: { minHeight: 52, fontSize: 16, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: theme.light.border, color: theme.light.text },
  darkInput: { color: theme.dark.text, borderColor: theme.dark.border, backgroundColor: theme.dark.input },
  button: { minHeight: 48, padding: 12, justifyContent: 'center', backgroundColor: theme.primary, borderRadius: 10, borderWidth: 2, borderColor: 'transparent' },
  focusedButton: { borderColor: theme.onPrimary },
  disabledButton: { backgroundColor: theme.disabled },
  buttonText: { color: theme.onPrimary, fontSize: 16, fontWeight: '600' },
});
