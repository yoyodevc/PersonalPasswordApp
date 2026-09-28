import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { router } from 'expo-router';
import { useAccount } from '../src/vault/account-context';
import { useVaultSession } from '../src/vault/session-context';
import { listDeviceSessions, type DeviceSession } from '../src/vault/account-devices';
import { SnapshotMfaError, SnapshotSessionRevokedError } from '../src/vault/snapshot-api';

export default function DevicesScreen() {
  const account = useAccount();
  const vault = useVaultSession();
  const dark = useColorScheme() === 'dark';
  const [listing, setListing] = useState<{ owner: string; devices: DeviceSession[] } | null>(null);
  const devices = listing?.owner === account.user?.id ? listing?.devices ?? null : null;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const generation = useRef(0);
  const request = useRef<AbortController | null>(null);
  const live = useRef({ owner: account.user?.id, status: vault.snapshot.status });
  live.current = { owner: account.user?.id, status: vault.snapshot.status };
  useEffect(() => {
    setListing(null);
    setMessage(null);
    setBusy(false);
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
      ensure();
      setListing({ owner, devices: result });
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

  const textStyle = [styles.text, dark && styles.darkText];
  return <SafeAreaView style={[styles.screen, dark && styles.darkScreen]}>
    <ScrollView contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={[textStyle, styles.heading]}>Account devices</Text>
      {!account.user ? <Text style={textStyle}>Sign in to your account to view its devices.</Text> : vault.snapshot.status !== 'unlocked' ? <Text style={textStyle}>Unlock your vault to view account devices.</Text> : <>
        <Text style={textStyle}>These are your active account sessions. Last activity reflects sign-in or token refresh, and may not show the last time a device was used.</Text>
        <Text style={textStyle}>Signing out does not erase encrypted vault copies stored on a device.</Text>
        <Pressable disabled={busy || account.busy} accessibilityRole="button" accessibilityLabel="Load account devices" style={styles.button} onPress={() => { void load(); }}><Text style={styles.buttonText}>{devices ? 'Refresh devices' : 'Load devices'}</Text></Pressable>
        {busy ? <ActivityIndicator accessibilityLabel="Loading devices" /> : null}
        {devices?.length === 0 ? <Text style={textStyle}>No active account sessions found.</Text> : null}
        {devices?.map((device) => <View key={device.id} style={styles.section}>
          <Text style={textStyle}>{device.label}{device.current ? ' · Current session' : ''}</Text>
          <Text style={textStyle}>Last activity: {device.lastActivity ? new Date(device.lastActivity).toLocaleString() : 'Unavailable'}</Text>
        </View>)}
        <Pressable disabled={busy || account.busy} accessibilityRole="button" style={styles.button} onPress={() => router.push('/mfa')}><Text style={styles.buttonText}>Account authenticator</Text></Pressable>
      </>}
      {message ? <Text accessibilityRole="alert" style={textStyle}>{message}</Text> : null}
      <Pressable accessibilityRole="button" style={styles.button} onPress={() => router.replace('/account')}><Text style={styles.buttonText}>Back to account</Text></Pressable>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F2F6F8' },
  darkScreen: { backgroundColor: '#101820' },
  content: { padding: 24, gap: 16 },
  section: { gap: 8, paddingVertical: 8 },
  text: { color: '#203747', fontSize: 16 },
  darkText: { color: '#E6EEF4' },
  heading: { fontSize: 28, fontWeight: '700' },
  button: { minHeight: 48, padding: 12, justifyContent: 'center', backgroundColor: '#0F766E', borderRadius: 10 },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
