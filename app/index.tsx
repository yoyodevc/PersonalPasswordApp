import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Alert, AppState, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View, useColorScheme } from 'react-native';
import { ActivityTextInput as TextInput } from '../src/ui/activity-text-input';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../src/ui/theme';

import { filterEntries, type RecordInput } from '../src/vault/records';
import { ClipboardController } from '../src/vault/clipboard';
import { nativeClipboard } from '../src/vault/native-clipboard';
import { nativeBackupDocuments } from '../src/vault/native-backup-documents';
import { generatePassword } from '../src/vault/password-generator';
import { estimatePasswordStrength } from '../src/vault/password-strength';
import { SecurityDashboard } from '../src/vault/security-dashboard';
import { router } from 'expo-router';
import type { BackupPreview } from '../src/vault/session';
import { toAutofillEntries } from '../src/vault/autofill';
import { nativeAutofill } from '../src/vault/native-autofill';
import { useVaultSession } from '../src/vault/session-context';

const clipboard = new ClipboardController(nativeClipboard);

export default function VaultScreen() {
  const { snapshot, busy, error, create, unlock, save, addEntry, updateEntry, deleteEntry, changePassword, exportBackup, previewBackup, restoreBackup, lock, pendingRestore, setPendingRestore } = useVaultSession();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [autofillAuthPending, setAutofillAuthPending] = useState(() => nativeAutofill.hasPendingAuthentication());

  useEffect(() => {
    const refreshAutofillAuth = () => setAutofillAuthPending(nativeAutofill.hasPendingAuthentication());
    let clipboardRetry: ReturnType<typeof setTimeout> | undefined;
    refreshAutofillAuth();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        refreshAutofillAuth();
        void clipboard.expireIfDue();
        if (clipboardRetry) clearTimeout(clipboardRetry);
        clipboardRetry = setTimeout(() => { void clipboard.expireIfDue(true); }, 1000);
      }
    });
    return () => { subscription.remove(); if (clipboardRetry) clearTimeout(clipboardRetry); };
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
      <CredentialShell title="Create your vault" subtitle="If you lose your master password, your vault cannot be recovered. Store it safely.">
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
  return <VaultUnlocked snapshot={snapshot} busy={busy} error={error} save={save} addEntry={addEntry} updateEntry={updateEntry} deleteEntry={deleteEntry} changePassword={changePassword} exportBackup={exportBackup} previewBackup={previewBackup} restoreBackup={restoreBackup} lock={lock} pendingRestore={pendingRestore} setPendingRestore={setPendingRestore} />;
}

type FormState = RecordInput;
const emptyForm: FormState = { title: '', username: '', password: '', url: '', notes: '', favorite: false };

function VaultUnlocked({ snapshot, busy, error, save, addEntry, updateEntry, deleteEntry, changePassword, exportBackup, previewBackup, restoreBackup, lock, pendingRestore, setPendingRestore }: {
  snapshot: Extract<ReturnType<typeof useVaultSession>['snapshot'], { status: 'unlocked' }>;
  busy: boolean;
  error: string | null;
  save(): Promise<void>;
  addEntry(input: RecordInput): void;
  updateEntry(id: string, input: RecordInput): void;
  deleteEntry(id: string): void;
  changePassword(currentPassword: string, newPassword: string, confirmation: string): Promise<void>;
  exportBackup(): Promise<Uint8Array>;
  previewBackup(password: string, candidate: Uint8Array): Promise<BackupPreview | undefined>;
  restoreBackup(password: string, candidate: Uint8Array): Promise<void>;
  lock(): void;
  pendingRestore: Uint8Array | null;
  setPendingRestore(candidate: Uint8Array | null): void;
}) {
  const dark = useColorScheme() === 'dark';
  const [query, setQuery] = useState('');
  const scroll = useRef<ScrollView>(null);
  const editorTop = useRef(0);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [currentMaster, setCurrentMaster] = useState('');
  const [newMaster, setNewMaster] = useState('');
  const [newMasterConfirmation, setNewMasterConfirmation] = useState('');
  const [restorePassword, setRestorePassword] = useState('');
  const { backupMessage, setBackupMessage, changeLabel } = useVaultSession();
  const [labelFilter, setLabelFilter] = useState<{ folder?: string; tag?: string }>({});
  const [renaming, setRenaming] = useState<{ kind: 'folder' | 'tag'; name: string } | null>(null);
  const [labelName, setLabelName] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const strength = useMemo(() => form.kind === 'note' ? null : estimatePasswordStrength(form.password), [form.kind, form.password]);
  const entries = filterEntries(snapshot.payload.entries, query, favoritesOnly, labelFilter);
  const folders = [...new Set(snapshot.payload.entries.flatMap((entry) => entry.folder ? [entry.folder] : []))].sort();
  const tags = [...new Set(snapshot.payload.entries.flatMap((entry) => entry.tags ?? []))].sort();
  const editLabel = (kind: 'folder' | 'tag', name: string, replacement: string | null) => {
    try {
      const next = replacement?.trim() ?? null;
      changeLabel(kind, name, next);
      if (kind === 'folder' && form.folder === name) setForm((current) => ({ ...current, folder: next }));
      if (kind === 'tag') setTagsText((current) => [...new Set(current.split(',').map((tag) => tag.trim()).flatMap((tag) => tag === name ? (next === null ? [] : [next]) : [tag]))].join(', '));
      setLabelFilter({});
      setRenaming(null);
      setFormError(null);
    } catch (failure) {
      setFormError(failure instanceof Error ? failure.message : 'Unable to change label');
    }
  };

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
      const input = { ...form, tags: tagsText.split(',') };
      if (editingId) updateEntry(editingId, input);
      else addEntry(input);
      setForm(emptyForm);
      setTagsText('');
      setEditingId(null);
      setFormError(null);
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : 'Invalid record');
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
    <SafeAreaView style={[styles.safe, styles.background, dark && styles.darkScreen]}>
    <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView ref={scroll} accessibilityLabel="Vault record list and editor" contentContainerStyle={[styles.content, dark && styles.darkScreen]} keyboardShouldPersistTaps="handled">
      <Text accessibilityRole="header" style={[styles.title, styles.vaultTitle, dark && styles.darkTitle]}>Your vault</Text>
      <Button title="Account" onPress={() => router.push('/account')} />
      <Button title="Sync encrypted vault" onPress={() => router.push('/sync')} />
      <Text style={[styles.small, dark && styles.darkText]}>{snapshot.payload.entries.length} records · {snapshot.dirty ? 'Unsaved changes' : 'All changes saved'}</Text>
      <View style={styles.toolbar}>
        <TextInput accessibilityLabel="Search records" placeholder="Search records" placeholderTextColor={dark ? theme.dark.border : theme.light.border} selectionColor={dark ? theme.dark.progress : theme.light.progress} style={[styles.input, dark && styles.darkInput]} value={query} onChangeText={setQuery} />
        <View style={styles.switchRow}><Text style={[styles.body, dark && styles.darkText]}>Favorites only</Text><Switch style={styles.switch} accessibilityLabel="Show favorite records only" trackColor={{ false: '#526777', true: '#0F766E' }} thumbColor="#FFFFFF" value={favoritesOnly} onValueChange={setFavoritesOnly} /></View>
      </View>
      <SecurityDashboard snapshot={snapshot} busy={busy} onEdit={(id) => {
        const entry = snapshot.payload.entries.find((candidate) => candidate.id === id);
        if (!entry) return;
        setEditingId(id);
        setForm(entry);
        setTagsText((entry.tags ?? []).join(', '));
        scroll.current?.scrollTo({ y: editorTop.current, animated: true });
      }} />
      <View style={[styles.panel, dark && styles.darkRow]}>
        <Text accessibilityRole="header" style={[styles.section, dark && styles.darkTitle]}>Folders and tags</Text>
        <Text style={[styles.small, dark && styles.darkText]}>Create labels in the record editor. Rename or remove them here, then save changes.</Text>
        {([['folder', folders], ['tag', tags]] as const).map(([kind, names]) => names.map((name) => (
          <View key={`${kind}:${name}`}>
            <Text style={[styles.body, dark && styles.darkText]}>{kind === 'folder' ? 'Folder' : 'Tag'}: {name}</Text>
            <Button title={`${labelFilter[kind] === name ? 'Clear' : 'Filter'} ${kind}: ${name}`} onPress={() => setLabelFilter((current) => ({ ...current, [kind]: current[kind] === name ? undefined : name }))} />
            <Button title={`Rename ${kind}: ${name}`} onPress={() => { setRenaming({ kind, name }); setLabelName(name); }} />
            <Button title={`Remove ${kind}: ${name}`} onPress={() => editLabel(kind, name, null)} />
          </View>
        )))}
        {renaming ? <View>
          <Text style={[styles.label, dark && styles.darkText]}>New label name</Text>
          <TextInput accessibilityLabel="New label name" value={labelName} onChangeText={setLabelName} maxLength={64} style={[styles.input, dark && styles.darkInput]} />
          <Button title="Apply label rename" onPress={() => editLabel(renaming.kind, renaming.name, labelName)} />
          <Button title="Cancel label rename" onPress={() => setRenaming(null)} />
        </View> : null}
      </View>
      {entries.length === 0 ? <Text style={[styles.subtitle, dark && styles.darkText]}>No matching records.</Text> : entries.map((entry) => (
        <View key={entry.id} style={[styles.row, dark && styles.darkRow]}>
          <View style={styles.rowText}><Text accessibilityRole="header" style={[styles.rowTitle, dark && styles.darkTitle]}>{entry.title}</Text><Text style={[styles.body, dark && styles.darkText]}>{entry.kind === 'note' ? 'Secure note' : entry.username || 'No username'}</Text><Text style={[styles.body, dark && styles.darkText]}>{entry.kind === 'note' ? 'Body' : 'Password'}: {revealedId === entry.id ? (entry.kind === 'note' ? entry.notes : entry.password) : '••••••••'}</Text></View>
          <View style={styles.rowButtons}>
            <Button title={revealedId === entry.id ? 'Hide' : 'Reveal'} onPress={() => setRevealedId(revealedId === entry.id ? null : entry.id)} />
            {revealedId === entry.id && entry.kind !== 'note' ? <Button title="Copy" onPress={() => { void clipboard.copy(entry.password).catch(() => setFormError('Unable to copy password')); }} /> : null}
            <Button title="Edit" onPress={() => { setEditingId(entry.id); setForm(entry); setTagsText((entry.tags ?? []).join(', ')); }} />
            <Button tone="danger" title="Delete" onPress={() => Alert.alert(entry.kind === 'note' ? 'Delete secure note?' : 'Delete login?', entry.title, [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deleteEntry(entry.id) }])} />
          </View>
        </View>
      ))}
      <View collapsable={false} onLayout={(event) => { editorTop.current = event.nativeEvent.layout.y; }} style={[styles.panel, dark && styles.darkRow]}>
      <Text accessibilityRole="header" style={[styles.section, dark && styles.darkTitle]}>{editingId ? 'Edit' : 'Add'} {form.kind === 'note' ? 'secure note' : 'login'}</Text>
      {!editingId ? <View style={styles.switchRow}><Text style={[styles.body, dark && styles.darkText]}>Secure note</Text><Switch style={styles.switch} accessibilityLabel="Create a secure note" value={form.kind === 'note'} onValueChange={(note) => setForm((current) => ({ ...current, kind: note ? 'note' : 'login', username: '', password: '', url: '' }))} /></View> : null}
      {(['title', 'username', 'password', 'url', 'notes'] as const).filter((field) => form.kind !== 'note' || field === 'title' || field === 'notes').map((field) => (
        <View key={field} style={styles.field}>
          <Text style={[styles.label, dark && styles.darkText]}>{field === 'url' ? 'Website' : field[0].toUpperCase() + field.slice(1)}</Text>
          <TextInput
            accessibilityLabel={form.kind === 'note' && field === 'notes' ? 'Note body' : field}
            autoCapitalize="none"
            autoCorrect={false}
            multiline={field === 'notes'}
            placeholder={form.kind === 'note' && field === 'notes' ? 'Note body' : field[0].toUpperCase() + field.slice(1)}
            placeholderTextColor={dark ? theme.dark.border : theme.light.border}
            selectionColor={dark ? '#5EEAD4' : '#0F766E'}
            secureTextEntry={field === 'password'}
            style={[styles.input, dark && styles.darkInput, field === 'notes' && styles.notes]}
            value={form[field]}
            onChangeText={(value) => setForm((current) => ({ ...current, [field]: value }))}
          />
          {field === 'password' ? <Button title="Generate password" onPress={() => { void makePassword(); }} /> : null}
          {field === 'password' && strength ? <View>
            <Text style={[styles.body, dark && styles.darkText]}>Strength: {strength.label}</Text>
            {strength.warning ? <Text style={[styles.small, dark && styles.darkText]}>{strength.warning}</Text> : null}
            {strength.suggestions.map((suggestion) => <Text key={suggestion} style={[styles.small, dark && styles.darkText]}>{suggestion}</Text>)}
            <Text style={[styles.small, dark && styles.darkText]}>Local estimate, not a guarantee.{strength.limited ? ' Uses the first 256 characters.' : ''}</Text>
          </View> : null}
        </View>
      ))}
      <View style={styles.switchRow}><Text style={[styles.body, dark && styles.darkText]}>Favorite</Text><Switch style={styles.switch} accessibilityLabel="Favorite record" trackColor={{ false: '#526777', true: '#0F766E' }} thumbColor="#FFFFFF" value={form.favorite} onValueChange={(favorite) => setForm((current) => ({ ...current, favorite }))} /></View>
      <Message error={formError} />
      <Text style={[styles.label, dark && styles.darkText]}>Folder (optional)</Text>
      <TextInput accessibilityLabel="Folder" placeholder="Folder (optional)" placeholderTextColor={dark ? theme.dark.border : theme.light.border} value={form.folder ?? ''} onChangeText={(folder) => setForm((current) => ({ ...current, folder }))} maxLength={64} style={[styles.input, dark && styles.darkInput]} />
      <Text style={[styles.label, dark && styles.darkText]}>Tags, separated by commas</Text>
      <TextInput accessibilityLabel="Tags" placeholder="Tags, separated by commas" placeholderTextColor={dark ? theme.dark.border : theme.light.border} value={tagsText} onChangeText={setTagsText} style={[styles.input, dark && styles.darkInput]} />
      <Button tone="primary" title={`${editingId ? 'Update' : 'Add'} ${form.kind === 'note' ? 'secure note' : 'login'}`} onPress={submit} />
      {editingId ? <Button title="Cancel edit" onPress={() => { setEditingId(null); setForm(emptyForm); setTagsText(''); }} /> : null}
      </View>
      <Message error={error} />
      <Action busy={busy} title={snapshot.dirty ? 'Save changes' : 'Saved'} onPress={() => { void save(); }} />
      <AutofillControls />
      <View collapsable={false} style={[styles.panel, dark && styles.darkRow]}>
      <Text accessibilityRole="header" style={[styles.section, dark && styles.darkTitle]}>Change master password</Text>
      <Text style={[styles.small, dark && styles.darkText]}>Save changes first. Older backups may still need the old password; changing it does not revoke copied vaults.</Text>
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
      </View>
      <View collapsable={false} style={[styles.panel, dark && styles.darkRow]}>
      <Text accessibilityRole="header" style={[styles.section, dark && styles.darkTitle]}>Encrypted backup</Text>
      <Text style={[styles.small, dark && styles.darkText]}>Only encrypted data is exported. Save changes first. Your chosen storage provider may save it online.</Text>
      <Button title="Export backup" onPress={() => {
        setBackupMessage(null);
        if (snapshot.dirty) {
          setBackupMessage('Save changes first');
          return;
        }
        void exportBackup().then((backup) => {
          lock();
          return nativeBackupDocuments.write(backup);
        }).catch(() => setBackupMessage('Export failed. A partial file may remain; delete it and retry.'));
      }} />
      <PasswordInput label="Backup master password" value={restorePassword} onChangeText={setRestorePassword} />
      <Button title={pendingRestore ? 'Restore selected backup' : 'Choose backup'} onPress={() => {
        setBackupMessage(null);
        if (pendingRestore) {
          void previewBackup(restorePassword, pendingRestore).then((preview) => {
            if (!preview) return;
            Alert.alert('Replace vault?', `${preview.recordCount} records · ${new Date(preview.updatedUtc).toLocaleString()}. Current saved vault will be kept for recovery. Unsaved changes will be discarded. The backup password becomes your master password.`, [
              { text: 'Cancel' },
              { text: 'Restore', style: 'destructive', onPress: () => {
                void restoreBackup(restorePassword, pendingRestore);
              } },
            ]);
          }).finally(() => setRestorePassword(''));
          return;
        }
        lock();
        void nativeBackupDocuments.read().then((candidate) => {
          if (candidate) setPendingRestore(candidate);
        }).catch(() => {
          setBackupMessage('Unable to read backup');
        });
      }} />
      {pendingRestore ? <Button title="Discard selected backup" onPress={() => setPendingRestore(null)} /> : null}
      {backupMessage ? <Text accessibilityRole="alert" style={[styles.small, dark && styles.darkText]}>{backupMessage}</Text> : null}
      </View>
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
    <View style={[styles.panel, dark && styles.darkRow]}>
      <Text accessibilityRole="header" style={[styles.section, dark && styles.darkTitle]}>Password autofill</Text>
      <Text style={[styles.small, dark && styles.darkText]}>{enabled ? 'Enabled. Android can suggest saved logins above the keyboard.' : 'Enable this app as Android’s autofill service to get login suggestions above the keyboard.'}</Text>
      <Button title={enabled ? 'Autofill settings' : 'Enable password autofill'} onPress={() => { void nativeAutofill.openSettings(); }} />
    </View>
  );
}

function Loading() {
  const dark = useColorScheme() === 'dark';
  return <SafeAreaView style={[styles.screen, dark && styles.darkScreen]}><ActivityIndicator color={dark ? theme.dark.progress : theme.light.progress} accessibilityLabel="Loading vault" /><StatusBar style={dark ? 'light' : 'dark'} /></SafeAreaView>;
}

function CredentialShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const dark = useColorScheme() === 'dark';
  return (
    <SafeAreaView style={[styles.screen, dark && styles.darkScreen]}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.credentialContent} keyboardShouldPersistTaps="handled">
      <Text style={[styles.eyebrow, dark && styles.darkText]}>PERSONAL PASSWORD</Text>
      <Text accessibilityRole="header" style={[styles.title, dark && styles.darkTitle]}>{title}</Text>
      <Text style={[styles.subtitle, dark && styles.darkText]}>{subtitle}</Text>
      <Button title="Account" onPress={() => router.push('/account')} />
      <View style={[styles.form, styles.panel, dark && styles.darkRow]}>{children}</View>
      </ScrollView>
      </KeyboardAvoidingView>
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
      placeholderTextColor={dark ? theme.dark.border : theme.light.border}
      selectionColor={dark ? '#5EEAD4' : '#0F766E'}
      secureTextEntry
      style={[styles.input, dark && styles.darkInput]}
      value={value}
      onChangeText={onChangeText}
    />
    </View>
  );
}

function Button({ title, onPress, tone = 'secondary' }: { title: string; onPress(): void; tone?: 'primary' | 'secondary' | 'danger' }) {
  const dark = useColorScheme() === 'dark';
  const [focused, setFocused] = useState(false);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} focusable onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onPress={onPress} style={({ pressed }) => [styles.button, dark && styles.darkButton, tone === 'primary' && styles.primaryButton, pressed && styles.pressedButton, focused && (tone === 'primary' ? styles.focusedPrimaryButton : dark ? styles.darkFocusedButton : styles.focusedButton)]}>
      <Text style={[styles.buttonText, dark && styles.darkButtonText, tone === 'danger' && (dark ? styles.darkError : styles.error), tone === 'primary' && styles.primaryButtonText]}>{title}</Text>
    </Pressable>
  );
}

function Action({ busy, title, onPress }: { busy: boolean; title: string; onPress(): void }) {
  const dark = useColorScheme() === 'dark';
  return busy ? <ActivityIndicator style={styles.working} color={dark ? theme.dark.progress : theme.light.progress} accessibilityLabel="Working" /> : <Button tone="primary" title={title} onPress={onPress} />;
}

function Message({ error }: { error: string | null }) {
  const dark = useColorScheme() === 'dark';
  return error ? <Text accessibilityRole="alert" style={[styles.error, dark && styles.darkError]}>{error}</Text> : null;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  background: { backgroundColor: theme.light.background },
  screen: { flex: 1, backgroundColor: theme.light.background, padding: 24 },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 16, padding: 20, paddingBottom: 48 },
  credentialContent: { flexGrow: 1, justifyContent: 'center', width: '100%', maxWidth: 480, alignSelf: 'center', paddingVertical: 32 },
  eyebrow: { color: '#486581', fontSize: 12, fontWeight: '700', letterSpacing: 2, textAlign: 'center', marginBottom: 16 },
  vaultTitle: { textAlign: 'left', marginTop: 16 },
  body: { color: '#334E68', fontSize: 15, lineHeight: 22 },
  label: { color: '#334E68', fontSize: 14, fontWeight: '600' },
  title: { color: '#102A43', fontSize: 28, fontWeight: '700', textAlign: 'center' },
  subtitle: { color: '#486581', fontSize: 16, lineHeight: 24, marginTop: 12, textAlign: 'center' },
  form: { gap: 16, marginTop: 32 },
  panel: { backgroundColor: '#FFFFFF', borderColor: '#D9E2EC', borderWidth: 1, borderRadius: 12, padding: 20, gap: 16 },
  input: { color: '#102A43', backgroundColor: '#FFFFFF', borderColor: '#71869A', borderRadius: 8, borderWidth: 1, fontSize: 16, minHeight: 52, paddingHorizontal: 14, paddingVertical: 12 },
  field: { gap: 8 },
  notes: { minHeight: 88, paddingTop: 12, textAlignVertical: 'top' },
  toolbar: { gap: 8 },
  switchRow: { minHeight: 48, gap: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  switch: { minHeight: 48, minWidth: 48 },
  row: { backgroundColor: '#FFFFFF', borderColor: '#D9E2EC', borderRadius: 12, borderWidth: 1, gap: 16, padding: 20 },
  rowText: { gap: 4 },
  rowTitle: { color: '#102A43', fontSize: 18, fontWeight: '700' },
  rowButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  section: { color: '#102A43', fontSize: 20, fontWeight: '700' },
  small: { color: '#486581', fontSize: 14, lineHeight: 21 },
  button: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 8, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#E8F0F2', borderWidth: 2, borderColor: '#71869A' },
  focusedButton: { borderColor: theme.light.text },
  darkFocusedButton: { borderColor: theme.dark.text },
  focusedPrimaryButton: { borderColor: theme.onPrimary },
  buttonText: { color: '#115E59', fontSize: 15, fontWeight: '600', textAlign: 'center' },
  darkButton: { backgroundColor: '#263C46', borderColor: '#71869A' },
  darkButtonText: { color: '#99F6E4' },
  primaryButton: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  primaryButtonText: { color: '#FFFFFF' },
  pressedButton: { borderColor: '#0F766E' },
  working: { minHeight: 48 },
  error: { color: '#BA2525', textAlign: 'center' },
  darkScreen: { backgroundColor: theme.dark.background },
  darkTitle: { color: '#F5F7FA' },
  darkText: { color: '#D5E2EC' },
  darkInput: { backgroundColor: '#101820', borderColor: '#71869A', color: '#F5F7FA' },
  darkRow: { backgroundColor: '#1E2A35', borderColor: '#3E5261' },
  darkError: { color: '#FFB4AB' },
});
