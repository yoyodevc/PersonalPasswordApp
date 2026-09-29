import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, useColorScheme } from 'react-native';
import { ActivityTextInput as TextInput } from '../src/ui/activity-text-input';
import Button from '../src/ui/action-button';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../src/ui/theme';
import { router } from 'expo-router';
import { useAccount } from '../src/vault/account-context';
import { useVaultSession } from '../src/vault/session-context';
import { type BackupPreview } from '../src/vault/session';
import { readRemoteSnapshot, writeRemoteSnapshot, SnapshotConflictError, SnapshotMfaError, SnapshotSessionRevokedError, type RemoteSnapshot } from '../src/vault/snapshot-api';

type Comparison = { local: Uint8Array; remote: RemoteSnapshot | null; preview: BackupPreview | null };

export default function SyncScreen() {
  const account = useAccount();
  const vault = useVaultSession();
  const dark = useColorScheme() === 'dark';
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const generation = useRef(0);
  const request = useRef<AbortController | null>(null);
  const live = useRef({ account, vault });
  live.current = { account, vault };
  const payload = vault.snapshot.status === 'unlocked' ? vault.snapshot.payload : null;
  const dirty = vault.snapshot.status === 'unlocked' && vault.snapshot.dirty;
  const enabled = !!account.user && !!payload && !dirty && !vault.busy && !account.busy;

  useEffect(() => {
    generation.current += 1;
    request.current?.abort();
    request.current = null;
    setComparison(null);
    setPassword('');
    setBusy(false);
    setMessage(null);
    return () => { generation.current += 1; request.current?.abort(); };
  }, [account.user?.id, payload, dirty]);

  const run = async (operation: (signal: AbortSignal, ensure: () => void) => Promise<void>) => {
    if (!enabled || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const current = generation.current;
    const owner = account.user!.id;
    const ensure = () => {
      const latest = live.current;
      if (controller.signal.aborted || current !== generation.current || latest.account.user?.id !== owner
        || latest.vault.snapshot.status !== 'unlocked' || latest.vault.snapshot.dirty
        || latest.vault.snapshot.payload !== payload) throw new Error('Sync cancelled');
    };
    const timeout = setTimeout(() => controller.abort(), 15_000);
    setBusy(true);
    setMessage(null);
    try {
      ensure();
      await operation(controller.signal, ensure);
    } catch (error) {
      if (current === generation.current) {
        if (error instanceof SnapshotSessionRevokedError) {
          vault.lock();
          void account.signOut();
        } else if (error instanceof SnapshotMfaError) {
          setComparison(null);
          setMessage('Complete account MFA before syncing. Open Account authenticator to set up or verify your current code.');
        } else if (error instanceof SnapshotConflictError) {
          setComparison(null);
          setMessage('The remote vault changed. Both saved versions remain intact. Check sync and inspect again.');
        } else {
          setMessage('Sync could not be completed. Your local saved vault is preserved. Check sync before retrying an upload.');
        }
      }
    } finally {
      clearTimeout(timeout);
      if (request.current === controller) request.current = null;
      if (current === generation.current) setBusy(false);
    }
  };

  const check = () => run(async (signal, ensure) => {
    const local = await vault.exportBackup();
    ensure();
    const remote = await readRemoteSnapshot(signal);
    ensure();
    if (remote && equalBytes(local, remote.envelope)) {
      setComparison(null);
      setMessage('Your saved vault matches the remote encrypted snapshot.');
    } else {
      setComparison({ local, remote, preview: null });
      setMessage(remote ? 'Both versions are preserved. Inspect the remote vault before choosing which version to keep.' : 'No remote snapshot exists. You can upload your saved encrypted vault.');
    }
  });

  const inspect = () => {
    const secret = password;
    setPassword('');
    return run(async (_signal, ensure) => {
      if (!comparison?.remote) return;
      const preview = await vault.previewBackup(secret, comparison.remote.envelope);
      ensure();
      if (!preview) throw new Error('Unable to authenticate remote vault');
      setComparison({ ...comparison, preview });
      setMessage('Remote vault authenticated locally. Choose a version explicitly. To use remote, enter its master password again.');
    });
  };

  const choose = (version: 'local' | 'remote') => {
    if (!comparison || (comparison.remote && !comparison.preview)) return;
    const selected = comparison;
    const current = generation.current;
    const secret = version === 'remote' ? password : '';
    setPassword('');
    Alert.alert(version === 'local' ? 'Use this device’s saved vault?' : 'Use the inspected remote vault?',
      version === 'local' ? 'This uploads only encrypted bytes. The inspected remote version will be replaced if its revision still matches.' : 'This replaces the local saved vault and locks it. The previous committed vault remains available for recovery. The remote master password becomes your master password.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Use selected version', onPress: () => {
          if (current !== generation.current || live.current.vault.snapshot.status !== 'unlocked' || live.current.account.user?.id !== account.user?.id) return;
          void run(async (signal, ensure) => {
            const local = await vault.exportBackup();
            ensure();
            if (!equalBytes(local, selected.local)) throw new Error('Local vault changed');
            if (version === 'local') {
              await writeRemoteSnapshot(selected.remote?.revision ?? 0, selected.local, signal);
              ensure();
              setComparison(null);
              setMessage('Encrypted vault uploaded.');
            } else {
              const remote = await readRemoteSnapshot(signal);
              ensure();
              if (!remote || remote.revision !== selected.remote!.revision || !equalBytes(remote.envelope, selected.remote!.envelope)) throw new SnapshotConflictError();
              if (!await vault.restoreSyncedSnapshot(secret, remote.envelope, selected.local, signal)) throw new Error('Unable to restore remote vault');
            }
          });
        } },
      ]);
  };

  const text = [styles.text, dark && styles.darkText];
  return <SafeAreaView style={[styles.safe, dark && styles.dark]}>
    <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text accessibilityRole="header" style={[...text, styles.heading]}>Encrypted vault sync</Text>
      <Text style={text}>Your master password stays on this device. Sync sends only your saved encrypted vault.</Text>
      {account.user ? <Button title="Account authenticator" onPress={() => router.push('/mfa')} /> : null}
      {!account.user ? <><Text style={text}>Sign in to your account to sync.</Text><Button title="Open account" onPress={() => router.push('/account')} /></> : !payload ? <Text style={text}>Unlock your local vault before syncing.</Text> : <>
        <Text style={text}>Local: {payload.entries.length} records · {new Date(payload.updatedUtc).toLocaleString()}</Text>
        {dirty ? <Text accessibilityRole="alert" style={text}>Save your changes in the vault before syncing. Offline edits remain available.</Text> : null}
        <Button title="Check sync" disabled={!enabled || busy} onPress={() => { void check(); }} />
        {comparison?.remote ? <>
          <Text style={text}>Remote revision {comparison.remote.revision} · {new Date(comparison.remote.updatedUtc).toLocaleString()}</Text>
          {comparison.preview ? <Text style={text}>Inspected remote: {comparison.preview.recordCount} records · {new Date(comparison.preview.updatedUtc).toLocaleString()}</Text> : null}
          <Text style={text}>Remote vault master password</Text>
          <TextInput accessibilityLabel="Remote vault master password" placeholder="Remote vault master password" placeholderTextColor={dark ? theme.dark.border : theme.light.border} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={1024} style={[styles.input, dark && styles.darkInput]} />
          <Button title="Inspect remote vault locally" disabled={!enabled || busy || !password} onPress={() => { void inspect(); }} />
          <Button title="Use inspected remote vault" disabled={!enabled || busy || !comparison.preview || !password} onPress={() => choose('remote')} />
        </> : null}
        {comparison ? <Button title="Use this device’s saved vault" disabled={!enabled || busy || (!!comparison.remote && !comparison.preview)} onPress={() => choose('local')} /> : null}
      </>}
      {busy ? <ActivityIndicator color={dark ? theme.dark.progress : theme.light.progress} accessibilityLabel="Sync in progress" /> : null}
      {message || vault.error ? <Text accessibilityRole="alert" style={text}>{message ?? vault.error}</Text> : null}
      <Button title="Back to vault" onPress={() => router.replace('/')} />
    </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function equalBytes(left: Uint8Array, right: Uint8Array): boolean {
  return left.length === right.length && left.every((byte, index) => byte === right[index]);
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  safe: { flex: 1, backgroundColor: theme.light.background },
  dark: { backgroundColor: theme.dark.background },
  content: { padding: 24, gap: 18 },
  text: { color: theme.light.text, fontSize: 16 },
  darkText: { color: theme.dark.text },
  heading: { fontSize: 26, fontWeight: '700' },
  input: { minHeight: 52, fontSize: 16, borderWidth: 1, borderColor: theme.light.border, borderRadius: 8, padding: 12, color: theme.light.text },
  darkInput: { color: theme.dark.text, borderColor: theme.dark.border, backgroundColor: theme.dark.input },
});
