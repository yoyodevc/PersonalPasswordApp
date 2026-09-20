import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Alert, AppState, Button, KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, StyleSheet, Switch, Text, TextInput, View, useColorScheme } from 'react-native';

import { filterEntries, type RecordInput } from '../src/vault/records';
import { ClipboardController } from '../src/vault/clipboard';
import { nativeClipboard } from '../src/vault/native-clipboard';
import { nativeBackupDocuments } from '../src/vault/native-backup-documents';
import { generatePassword } from '../src/vault/password-generator';
import { toAutofillEntries } from '../src/vault/autofill';
import { nativeAutofill } from '../src/vault/native-autofill';
import { useVaultSession } from '../src/vault/session-context';

export default function VaultScreen() {
  const { snapshot, busy, error, create, unlock, save, addEntry, updateEntry, deleteEntry, changePassword, exportBackup, restoreBackup, lock } = useVaultSession();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [autofillAuthPending, setAutofillAuthPending] = useState(() => nativeAutofill.hasPendingAuthentication());

  useEffect(() => {
    const refreshAutofillAuth = () => setAutofillAuthPending(nativeAutofill.hasPendingAuthentication());
    refreshAutofillAuth();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') refreshAutofillAuth();
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (snapshot.status === 'unlocked') nativeAutofill.setEntries(toAutofillEntries(snapshot.payload.entries));
    else nativeAutofill.clearEntries();
  }, [snapshot]);

  useEffect(() => {
    if (!autofillAuthPending || snapshot.status !== 'unlocked') return;
    void nativeAutofill.completeAuthentication().then((completed) => {
      if (completed) setAutofillAuthPending(false);
    });
  }, [autofillAuthPending, snapshot.status]);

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
      <CredentialShell title={autofillAuthPending ? 'Unlock to fill login' : 'Vault locked'} subtitle={autofillAuthPending ? 'Unlock Personal Password to return a login suggestion.' : 'Enter master password to open saved logins.'}>
        <PasswordInput label="Master password" value={password} onChangeText={setPassword} />
        <Action busy={busy} title="Unlock" onPress={() => {
          void unlock(password).finally(() => setPassword(''));
        }} />
        {autofillAuthPending ? <Button title="Cancel autofill" onPress={() => { nativeAutofill.cancelAuthentication(); setAutofillAuthPending(false); }} /> : null}
        <Message error={error} />
      </CredentialShell>
    );
  }
  return <VaultUnlocked snapshot={snapshot} busy={busy} error={error} save={save} addEntry={addEntry} updateEntry={updateEntry} deleteEntry={deleteEntry} changePassword={changePassword} exportBackup={exportBackup} restoreBackup={restoreBackup} lock={lock} />;
}

type FormState = RecordInput;
const emptyForm: FormState = { title: '', username: '', password: '', url: '', notes: '', favorite: false };

function VaultUnlocked({ snapshot, busy, error, save, addEntry, updateEntry, deleteEntry, changePassword, exportBackup, restoreBackup, lock }: {
  snapshot: Extract<ReturnType<typeof useVaultSession>['snapshot'], { status: 'unlocked' }>;
  busy: boolean;
  error: string | null;
  save(): Promise<void>;
  addEntry(input: RecordInput): void;
  updateEntry(id: string, input: RecordInput): void;
  deleteEntry(id: string): void;
  changePassword(currentPassword: string, newPassword: string, confirmation: string): Promise<void>;
  exportBackup(): Promise<Uint8Array>;
  restoreBackup(password: string, candidate: Uint8Array): Promise<void>;
  lock(): void;
}) {
  const dark = useColorScheme() === 'dark';
  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [currentMaster, setCurrentMaster] = useState('');
  const [newMaster, setNewMaster] = useState('');
  const [newMasterConfirmation, setNewMasterConfirmation] = useState('');
  const [restorePassword, setRestorePassword] = useState('');
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const clipboard = useRef(new ClipboardController(nativeClipboard)).current;
  const entries = filterEntries(snapshot.payload.entries, query, favoritesOnly);

  useEffect(() => {
    if (!revealedId) return undefined;
    const timer = setTimeout(() => setRevealedId(null), 15_000);
    return () => clearTimeout(timer);
  }, [revealedId]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') setRevealedId(null);
    });
    return () => subscription.remove();
  }, []);

  const submit = () => {
    try {
      if (editingId) updateEntry(editingId, form);
      else addEntry(form);
      setForm(emptyForm);
      setEditingId(null);
      setFormError(null);
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : 'Invalid login');
    }
  };

  const makePassword = async () => {
    try {
      const password = await generatePassword();
      setForm((current) => ({ ...current, password }));
      setFormError(null);
    } catch {
      setFormError('Unable to generate password');
    }
  };

  return (
    <SafeAreaView style={[styles.safe, dark && styles.darkScreen]}>
    <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView accessibilityLabel="Vault login list and editor" contentContainerStyle={[styles.content, dark && styles.darkScreen]} keyboardShouldPersistTaps="handled">
      <Text accessibilityRole="header" style={[styles.title, dark && styles.darkTitle]}>Vault unlocked</Text>
      <View style={styles.toolbar}>
        <TextInput accessibilityLabel="Search logins" placeholder="Search" placeholderTextColor={dark ? '#B8C7D3' : undefined} style={[styles.input, dark && styles.darkInput]} value={query} onChangeText={setQuery} />
        <View style={styles.switchRow}><Text style={dark && styles.darkText}>Favorites only</Text><Switch accessibilityLabel="Show favorite logins only" value={favoritesOnly} onValueChange={setFavoritesOnly} /></View>
      </View>
      {entries.length === 0 ? <Text style={[styles.subtitle, dark && styles.darkText]}>No matching logins.</Text> : entries.map((entry) => (
        <View key={entry.id} style={[styles.row, dark && styles.darkRow]} accessible accessibilityLabel={`Login ${entry.title}`}>
          <View style={styles.rowText}><Text style={[styles.rowTitle, dark && styles.darkTitle]}>{entry.title}</Text><Text style={dark && styles.darkText}>{entry.username || 'No username'}</Text><Text style={dark && styles.darkText}>Password: {revealedId === entry.id ? entry.password : '••••••••'}</Text></View>
          <View style={styles.rowButtons}>
            <Button title={revealedId === entry.id ? 'Hide' : 'Reveal'} onPress={() => setRevealedId(revealedId === entry.id ? null : entry.id)} />
            {revealedId === entry.id ? <Button title="Copy" onPress={() => { void clipboard.copy(entry.password).catch(() => setFormError('Unable to copy password')); }} /> : null}
            <Button title="Edit" onPress={() => { setEditingId(entry.id); setForm(entry); }} />
            <Button title="Delete" onPress={() => Alert.alert('Delete login?', entry.title, [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deleteEntry(entry.id) }])} />
          </View>
        </View>
      ))}
      <Text style={styles.section}>{editingId ? 'Edit login' : 'Add login'}</Text>
      {(['title', 'username', 'password', 'url', 'notes'] as const).map((field) => (
        <View key={field} style={styles.field}>
          <TextInput
            accessibilityLabel={field}
            autoCapitalize="none"
            autoCorrect={false}
            multiline={field === 'notes'}
            placeholder={field[0].toUpperCase() + field.slice(1)}
            secureTextEntry={field === 'password'}
            style={[styles.input, field === 'notes' && styles.notes]}
            value={form[field]}
            onChangeText={(value) => setForm((current) => ({ ...current, [field]: value }))}
          />
          {field === 'password' ? <Button title="Generate password" onPress={() => { void makePassword(); }} /> : null}
        </View>
      ))}
      <View style={styles.switchRow}><Text>Favorite</Text><Switch value={form.favorite} onValueChange={(favorite) => setForm((current) => ({ ...current, favorite }))} /></View>
      {formError ? <Text accessibilityRole="alert" style={styles.error}>{formError}</Text> : null}
      <Button title={editingId ? 'Update login' : 'Add login'} onPress={submit} />
      {editingId ? <Button title="Cancel edit" onPress={() => { setEditingId(null); setForm(emptyForm); }} /> : null}
      <Message error={error} />
      <Action busy={busy} title={snapshot.dirty ? 'Save changes' : 'Saved'} onPress={() => { void save(); }} />
      <AutofillControls />
      <Text accessibilityRole="header" style={[styles.section, dark && styles.darkTitle]}>Change master password</Text>
      <Text style={[styles.small, dark && styles.darkText]}>Older backup copy may still need the old password.</Text>
      <PasswordInput label="Current master password" value={currentMaster} onChangeText={setCurrentMaster} />
      <PasswordInput label="New master password" value={newMaster} onChangeText={setNewMaster} />
      <PasswordInput label="Confirm new master password" value={newMasterConfirmation} onChangeText={setNewMasterConfirmation} />
      <Button title="Change master password" onPress={() => {
        void changePassword(currentMaster, newMaster, newMasterConfirmation).finally(() => {
          setCurrentMaster('');
          setNewMaster('');
          setNewMasterConfirmation('');
        });
      }} />
      <Text accessibilityRole="header" style={[styles.section, dark && styles.darkTitle]}>Encrypted backup</Text>
      <Text style={[styles.small, dark && styles.darkText]}>Backup contains ciphertext only. Save changes first.</Text>
      <Button title="Export backup" onPress={() => {
        if (snapshot.dirty) {
          setBackupMessage('Save changes first');
          return;
        }
        void exportBackup().then(nativeBackupDocuments.write).then(() => setBackupMessage('Backup saved')).catch(() => setBackupMessage('Unable to export backup'));
      }} />
      <PasswordInput label="Backup master password" value={restorePassword} onChangeText={setRestorePassword} />
      <Button title="Restore backup" onPress={() => {
        void nativeBackupDocuments.read().then((candidate) => {
          if (!candidate) return;
          Alert.alert('Replace vault?', 'Current vault will be preserved as the previous generation.', [
            { text: 'Cancel' },
            { text: 'Restore', style: 'destructive', onPress: () => {
              void restoreBackup(restorePassword, candidate).finally(() => setRestorePassword(''));
            } },
          ]);
        }).catch(() => setBackupMessage('Unable to read backup'));
      }} />
      {backupMessage ? <Text accessibilityRole="alert" style={[styles.small, dark && styles.darkText]}>{backupMessage}</Text> : null}
      <Button title="Lock vault" onPress={lock} />
      <StatusBar style={dark ? 'light' : 'dark'} />
    </ScrollView>
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function AutofillControls() {
  const dark = useColorScheme() === 'dark';
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const refresh = () => { void nativeAutofill.isEnabled().then(setEnabled); };
    refresh();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') refresh();
    });
    return () => subscription.remove();
  }, []);

  if (Platform.OS !== 'android') return null;
  return (
    <View style={styles.autofill}>
      <Text style={[styles.section, dark && styles.darkTitle]}>Password autofill</Text>
      <Text style={[styles.small, dark && styles.darkText]}>{enabled ? 'Enabled. Android can suggest saved logins above the keyboard.' : 'Enable this app as Android’s autofill service to get login suggestions above the keyboard.'}</Text>
      <Button title={enabled ? 'Autofill settings' : 'Enable password autofill'} onPress={() => { void nativeAutofill.openSettings(); }} />
    </View>
  );
}

function Loading() {
  const dark = useColorScheme() === 'dark';
  return <SafeAreaView style={[styles.screen, dark && styles.darkScreen]}><ActivityIndicator accessibilityLabel="Loading vault" /></SafeAreaView>;
}

function CredentialShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const dark = useColorScheme() === 'dark';
  return (
    <SafeAreaView style={[styles.screen, dark && styles.darkScreen]}>
      <Text accessibilityRole="header" style={[styles.title, dark && styles.darkTitle]}>{title}</Text>
      <Text style={[styles.subtitle, dark && styles.darkText]}>{subtitle}</Text>
      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      <StatusBar style={dark ? 'light' : 'dark'} />
    </SafeAreaView>
  );
}

function PasswordInput({ label, value, onChangeText }: { label: string; value: string; onChangeText(value: string): void }) {
  const dark = useColorScheme() === 'dark';
  return (
    <TextInput
      accessibilityLabel={label}
      autoCapitalize="none"
      autoCorrect={false}
      placeholder={label}
      placeholderTextColor={dark ? '#B8C7D3' : undefined}
      secureTextEntry
      style={[styles.input, dark && styles.darkInput]}
      value={value}
      onChangeText={onChangeText}
    />
  );
}

function Action({ busy, title, onPress }: { busy: boolean; title: string; onPress(): void }) {
  return busy ? <ActivityIndicator accessibilityLabel="Working" /> : <Button title={title} onPress={onPress} />;
}

function Message({ error }: { error: string | null }) {
  const dark = useColorScheme() === 'dark';
  return error ? <Text accessibilityRole="alert" style={[styles.error, dark && styles.darkError]}>{error}</Text> : null;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  screen: { flex: 1, backgroundColor: '#F5F7FA', justifyContent: 'center', padding: 24 },
  content: { backgroundColor: '#F5F7FA', gap: 12, padding: 24 },
  title: { color: '#102A43', fontSize: 28, fontWeight: '700', textAlign: 'center' },
  subtitle: { color: '#486581', fontSize: 16, lineHeight: 24, marginTop: 12, textAlign: 'center' },
  form: { gap: 16, marginTop: 32 },
  autofill: { gap: 8 },
  input: { backgroundColor: '#FFFFFF', borderColor: '#BCCCDC', borderRadius: 8, borderWidth: 1, minHeight: 48, paddingHorizontal: 14 },
  field: { gap: 8 },
  notes: { minHeight: 88, paddingTop: 12, textAlignVertical: 'top' },
  toolbar: { gap: 8 },
  switchRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  row: { backgroundColor: '#FFFFFF', borderColor: '#D9E2EC', borderRadius: 8, borderWidth: 1, gap: 8, padding: 12 },
  rowText: { gap: 4 },
  rowTitle: { color: '#102A43', fontSize: 18, fontWeight: '700' },
  rowButtons: { flexDirection: 'row', justifyContent: 'flex-end' },
  section: { color: '#102A43', fontSize: 20, fontWeight: '700', marginTop: 12 },
  small: { color: '#486581', fontSize: 13 },
  error: { color: '#BA2525', textAlign: 'center' },
  darkScreen: { backgroundColor: '#101820' },
  darkTitle: { color: '#F5F7FA' },
  darkText: { color: '#D5E2EC' },
  darkInput: { backgroundColor: '#1E2A35', borderColor: '#526777', color: '#F5F7FA' },
  darkRow: { backgroundColor: '#1E2A35', borderColor: '#526777' },
  darkError: { color: '#FFB4AB' },
});
