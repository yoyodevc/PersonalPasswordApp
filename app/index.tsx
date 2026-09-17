import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Alert, AppState, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Switch, Text, TextInput, View, useColorScheme, type ButtonProps } from 'react-native';

import { filterEntries, type RecordInput } from '../src/vault/records';
import { ClipboardController } from '../src/vault/clipboard';
import { nativeClipboard } from '../src/vault/native-clipboard';
import { nativeBackupDocuments } from '../src/vault/native-backup-documents';
import { generatePassword } from '../src/vault/password-generator';
import { useVaultSession } from '../src/vault/session-context';

export default function VaultScreen() {
  const { snapshot, busy, error, create, unlock, save, addEntry, updateEntry, deleteEntry, changePassword, exportBackup, restoreBackup, lock } = useVaultSession();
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
      <Brand />
      <Text accessibilityRole="header" style={[styles.title, dark && styles.darkTitle]}>Your logins</Text>
      <View style={styles.toolbar}>
        <TextInput accessibilityLabel="Search logins" placeholder="Search" placeholderTextColor={dark ? '#B8C7D3' : undefined} style={[styles.input, dark && styles.darkInput]} value={query} onChangeText={setQuery} />
        <View style={styles.switchRow}><Text style={dark && styles.darkText}>Favorites only</Text><Switch accessibilityLabel="Show favorite logins only" value={favoritesOnly} onValueChange={setFavoritesOnly} /></View>
      </View>
      {entries.length === 0 ? <Text style={[styles.subtitle, dark && styles.darkText]}>No matching logins.</Text> : entries.map((entry) => (
        <View key={entry.id} style={[styles.row, dark && styles.darkRow]} accessible={false}>
          <View style={styles.rowText}><Text style={[styles.rowTitle, dark && styles.darkTitle]}>{entry.title}</Text><Text style={dark && styles.darkText}>{entry.username || 'No username'}</Text><Text style={dark && styles.darkText}>Password: {revealedId === entry.id ? entry.password : '••••••••'}</Text></View>
          <View style={styles.rowButtons}>
            <Button title={revealedId === entry.id ? 'Hide' : 'Reveal'} accessibilityLabel={`${revealedId === entry.id ? 'Hide' : 'Reveal'} password for ${entry.title}`} onPress={() => setRevealedId(revealedId === entry.id ? null : entry.id)} />
            {revealedId === entry.id ? <Button title="Copy" accessibilityLabel={`Copy password for ${entry.title}`} onPress={() => { void clipboard.copy(entry.password).catch(() => setFormError('Unable to copy password')); }} /> : null}
            <Button title="Edit" accessibilityLabel={`Edit login ${entry.title}`} onPress={() => { setEditingId(entry.id); setForm(entry); }} />
            <Button title="Delete" accessibilityLabel={`Delete login ${entry.title}`} onPress={() => Alert.alert('Delete login?', entry.title, [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deleteEntry(entry.id) }])} />
          </View>
        </View>
      ))}
      <Text accessibilityRole="header" style={[styles.section, dark && styles.darkTitle]}>{editingId ? 'Edit login' : 'Add login'}</Text>
      {(['title', 'username', 'password', 'url', 'notes'] as const).map((field) => (
        <View key={field} style={styles.field}>
          <Text style={[styles.label, dark && styles.darkText]}>{field[0].toUpperCase() + field.slice(1)}</Text>
          <TextInput
            accessibilityLabel={field}
            autoCapitalize="none"
            autoCorrect={false}
            multiline={field === 'notes'}
            placeholder={field[0].toUpperCase() + field.slice(1)}
            placeholderTextColor={dark ? '#A8B8C8' : '#62748A'}
            secureTextEntry={field === 'password'}
            style={[styles.input, dark && styles.darkInput, field === 'notes' && styles.notes]}
            value={form[field]}
            onChangeText={(value) => setForm((current) => ({ ...current, [field]: value }))}
          />
          {field === 'password' ? <Button title="Generate password" onPress={() => { void makePassword(); }} /> : null}
        </View>
      ))}
      <View style={styles.switchRow}><Text style={dark && styles.darkText}>Favorite</Text><Switch accessibilityLabel="Favorite login" value={form.favorite} onValueChange={(favorite) => setForm((current) => ({ ...current, favorite }))} /></View>
      {formError ? <Text accessibilityRole="alert" style={[styles.error, dark && styles.darkError]}>{formError}</Text> : null}
      <Button primary title={editingId ? 'Update login' : 'Add login'} onPress={submit} />
      {editingId ? <Button title="Cancel edit" onPress={() => { setEditingId(null); setForm(emptyForm); }} /> : null}
      <Message error={error} />
      <Action busy={busy} title={snapshot.dirty ? 'Save changes' : 'Saved'} onPress={() => { void save(); }} />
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

function Loading() {
  const dark = useColorScheme() === 'dark';
  return <SafeAreaView style={[styles.screen, dark && styles.darkScreen]}><ActivityIndicator accessibilityLabel="Loading vault" /></SafeAreaView>;
}

function CredentialShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const dark = useColorScheme() === 'dark';
  return (
    <SafeAreaView style={[styles.screen, dark && styles.darkScreen]}>
      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
        <Brand />
        <Text accessibilityRole="header" style={[styles.title, dark && styles.darkTitle]}>{title}</Text>
        <Text style={[styles.subtitle, dark && styles.darkText]}>{subtitle}</Text>
        {children}
      </ScrollView>
      <StatusBar style={dark ? 'light' : 'dark'} />
    </SafeAreaView>
  );
}

function PasswordInput({ label, value, onChangeText }: { label: string; value: string; onChangeText(value: string): void }) {
  const dark = useColorScheme() === 'dark';
  return (
    <View style={styles.field}>
    <Text style={[styles.label, dark && styles.darkText]}>{label}</Text>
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
    </View>
  );
}

function Action({ busy, title, onPress }: { busy: boolean; title: string; onPress(): void }) {
  return busy ? <ActivityIndicator accessibilityLabel="Working" /> : <Button primary title={title} onPress={onPress} />;
}

function Brand() {
  const dark = useColorScheme() === 'dark';
  return (
    <View style={styles.brand} accessible accessibilityLabel="Personal Vault">
      <View style={styles.logo}>
        <View style={styles.logoShackle} />
        <View style={styles.logoBody}><View style={styles.logoKeyhole} /></View>
      </View>
      <Text style={[styles.brandName, dark && styles.darkTitle]}>Personal Vault</Text>
    </View>
  );
}

function Button({ title, onPress, accessibilityLabel, disabled, primary = false }: Pick<ButtonProps, 'title' | 'onPress' | 'accessibilityLabel' | 'disabled'> & { primary?: boolean }) {
  const dark = useColorScheme() === 'dark';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel || title} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button, dark && styles.darkButton, primary && styles.primaryButton, (pressed || disabled) && styles.buttonMuted]}>
      <Text style={[styles.buttonText, dark && styles.darkText, primary && styles.primaryButtonText]}>{title}</Text>
    </Pressable>
  );
}

function Message({ error }: { error: string | null }) {
  const dark = useColorScheme() === 'dark';
  return error ? <Text accessibilityRole="alert" style={[styles.error, dark && styles.darkError]}>{error}</Text> : null;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  screen: { flex: 1, backgroundColor: '#F3F6FA' },
  content: { backgroundColor: '#F3F6FA', gap: 16, padding: 24, paddingBottom: 48, width: '100%', maxWidth: 680, alignSelf: 'center' },
  title: { color: '#142B45', fontSize: 30, fontWeight: '700', letterSpacing: -0.6 },
  subtitle: { color: '#52657B', fontSize: 16, lineHeight: 24, marginBottom: 8 },
  form: { flexGrow: 1, justifyContent: 'center', gap: 20, padding: 24, width: '100%', maxWidth: 480, alignSelf: 'center' },
  input: { backgroundColor: '#FFFFFF', color: '#142B45', borderColor: '#CBD5E1', borderRadius: 12, borderWidth: 1, minHeight: 52, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16 },
  label: { color: '#344B63', fontSize: 14, fontWeight: '600' },
  field: { gap: 8 },
  notes: { minHeight: 88, paddingTop: 12, textAlignVertical: 'top' },
  toolbar: { gap: 12, marginBottom: 8 },
  switchRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', gap: 12, minHeight: 48 },
  row: { backgroundColor: '#FFFFFF', borderColor: '#DCE4ED', borderRadius: 16, borderWidth: 1, gap: 20, padding: 20 },
  rowText: { gap: 8 },
  rowTitle: { color: '#102A43', fontSize: 18, fontWeight: '700' },
  rowButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  section: { color: '#142B45', fontSize: 21, fontWeight: '700', marginTop: 24, marginBottom: 4 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  brandName: { color: '#142B45', fontSize: 17, fontWeight: '700', letterSpacing: 0.3, flexShrink: 1 },
  logo: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#142B45', alignItems: 'center', justifyContent: 'center' },
  logoShackle: { width: 18, height: 16, borderWidth: 3, borderColor: '#64D8CB', borderTopLeftRadius: 10, borderTopRightRadius: 10, marginBottom: -3 },
  logoBody: { width: 26, height: 19, borderRadius: 5, backgroundColor: '#64D8CB', alignItems: 'center', justifyContent: 'center' },
  logoKeyhole: { width: 4, height: 8, borderRadius: 2, backgroundColor: '#142B45' },
  button: { minHeight: 48, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', flexShrink: 1 },
  buttonText: { color: '#344B63', fontSize: 15, fontWeight: '600', textAlign: 'center' },
  darkButton: { backgroundColor: '#1E2A35', borderColor: '#526777' },
  primaryButton: { backgroundColor: '#146B63', borderColor: '#146B63' },
  primaryButtonText: { color: '#FFFFFF' },
  buttonMuted: { opacity: 0.65 },
  small: { color: '#486581', fontSize: 13 },
  error: { color: '#BA2525', textAlign: 'center' },
  darkScreen: { backgroundColor: '#101820' },
  darkTitle: { color: '#F5F7FA' },
  darkText: { color: '#D5E2EC' },
  darkInput: { backgroundColor: '#1E2A35', borderColor: '#526777', color: '#F5F7FA' },
  darkRow: { backgroundColor: '#1E2A35', borderColor: '#526777' },
  darkError: { color: '#FFB4AB' },
});
