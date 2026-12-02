import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, AppState, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { ActivityTextInput as TextInput } from '../src/ui/activity-text-input';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { theme } from '../src/ui/theme';
import { Avatar, Badge, BrandMark, Button, Card, Chip, FieldLabel, NavRow, Notice, Screen, SectionLabel, StrengthMeter, Tabs, useInputProps, usePalette } from '../src/ui/kit';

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
type Tab = 'vault' | 'security' | 'settings';
const emptyForm: FormState = { title: '', username: '', password: '', url: '', notes: '', favorite: false };
const tabs = [{ key: 'vault', title: 'Vault' }, { key: 'security', title: 'Security' }, { key: 'settings', title: 'Settings' }] as const;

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
  const { c, s: kit } = usePalette();
  const input = useInputProps();
  const notesInput = useInputProps(true);
  const [query, setQuery] = useState('');
  const scroll = useRef<ScrollView>(null);
  const { backupMessage, setBackupMessage, changeLabel } = useVaultSession();
  const [tab, setTab] = useState<Tab>(() => pendingRestore || backupMessage ? 'settings' : 'vault');
  const [editorOpen, setEditorOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [currentMaster, setCurrentMaster] = useState('');
  const [newMaster, setNewMaster] = useState('');
  const [newMasterConfirmation, setNewMasterConfirmation] = useState('');
  const [restorePassword, setRestorePassword] = useState('');
  const [labelFilter, setLabelFilter] = useState<{ folder?: string; tag?: string }>({});
  const [renaming, setRenaming] = useState<{ kind: 'folder' | 'tag'; name: string } | null>(null);
  const [labelName, setLabelName] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const strength = useMemo(() => form.kind === 'note' ? null : estimatePasswordStrength(form.password), [form.kind, form.password]);
  const entries = filterEntries(snapshot.payload.entries, query, favoritesOnly, labelFilter);
  const folders = [...new Set(snapshot.payload.entries.flatMap((entry) => entry.folder ? [entry.folder] : []))].sort();
  const tags = [...new Set(snapshot.payload.entries.flatMap((entry) => entry.tags ?? []))].sort();
  const noun = form.kind === 'note' ? 'secure note' : 'login';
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

  const openEditor = (id?: string) => {
    const entry = id ? snapshot.payload.entries.find((candidate) => candidate.id === id) : undefined;
    if (id && !entry) return;
    setEditingId(entry ? entry.id : null);
    setForm(entry ?? emptyForm);
    setTagsText((entry?.tags ?? []).join(', '));
    setFormError(null);
    setTab('vault');
    setEditorOpen(true);
    scroll.current?.scrollTo({ y: 0, animated: true });
  };

  const closeEditor = () => {
    setEditingId(null);
    setForm(emptyForm);
    setTagsText('');
    setFormError(null);
    setEditorOpen(false);
  };

  const submit = () => {
    try {
      const input = { ...form, tags: tagsText.split(',') };
      if (editingId) updateEntry(editingId, input);
      else addEntry(input);
      setForm(emptyForm);
      setTagsText('');
      setEditingId(null);
      setFormError(null);
      setEditorOpen(false);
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

  const editor = (
    <Card title={`${editingId ? 'Edit' : 'Add'} ${noun}`} right={<Button variant="ghost" compact title={editingId ? 'Cancel edit' : 'Cancel'} onPress={closeEditor} />}>
      {!editingId ? <Tabs tabs={[{ key: 'login', title: 'Login' }, { key: 'note', title: 'Secure note' }] as const} value={form.kind === 'note' ? 'note' : 'login'} onChange={(kind) => {
        if ((form.kind === 'note') === (kind === 'note')) return;
        setForm((current) => ({ ...current, kind, username: '', password: '', url: '' }));
      }} /> : null}
      {(['title', 'username', 'password', 'url', 'notes'] as const).filter((field) => form.kind !== 'note' || field === 'title' || field === 'notes').map((field) => (
        <View key={field} style={styles.field}>
          <FieldLabel>{field === 'url' ? 'Website' : field === 'notes' && form.kind === 'note' ? 'Note body' : field[0].toUpperCase() + field.slice(1)}</FieldLabel>
          <TextInput
            {...(field === 'notes' ? notesInput : input)}
            accessibilityLabel={form.kind === 'note' && field === 'notes' ? 'Note body' : field}
            autoCapitalize="none"
            autoCorrect={false}
            multiline={field === 'notes'}
            placeholder={form.kind === 'note' && field === 'notes' ? 'Note body' : field === 'url' ? 'https://' : field[0].toUpperCase() + field.slice(1)}
            secureTextEntry={field === 'password'}
            value={form[field]}
            onChangeText={(value) => setForm((current) => ({ ...current, [field]: value }))}
          />
          {field === 'password' ? <Button compact title="Generate password" onPress={() => { void makePassword(); }} /> : null}
          {field === 'password' && strength ? <View style={styles.strength}>
            <StrengthMeter score={strength.score} label={strength.label} />
            {strength.warning ? <Text style={kit.small}>{strength.warning}</Text> : null}
            {strength.suggestions.map((suggestion) => <Text key={suggestion} style={kit.small}>{suggestion}</Text>)}
            <Text style={kit.small}>Local estimate, not a guarantee.{strength.limited ? ' Uses the first 256 characters.' : ''}</Text>
          </View> : null}
        </View>
      ))}
      <View style={styles.field}>
        <FieldLabel>Folder (optional)</FieldLabel>
        <TextInput {...input} accessibilityLabel="Folder" placeholder="Folder (optional)" value={form.folder ?? ''} onChangeText={(folder) => setForm((current) => ({ ...current, folder }))} maxLength={64} />
      </View>
      <View style={styles.field}>
        <FieldLabel>Tags, separated by commas</FieldLabel>
        <TextInput {...input} accessibilityLabel="Tags" placeholder="Tags, separated by commas" value={tagsText} onChangeText={setTagsText} />
      </View>
      <View style={styles.switchRow}>
        <View style={styles.grow}>
          <Text style={kit.bodyStrong}>Favorite</Text>
          <Text style={kit.small}>Pin it to the Favorites filter.</Text>
        </View>
        <Switch style={styles.switch} accessibilityLabel="Favorite record" trackColor={{ false: theme.disabled, true: theme.primary }} thumbColor="#FFFFFF" value={form.favorite} onValueChange={(favorite) => setForm((current) => ({ ...current, favorite }))} />
      </View>
      <Message error={formError} />
      <Button variant="primary" title={`${editingId ? 'Update' : 'Add'} ${noun}`} onPress={submit} />
    </Card>
  );

  const vaultTab = editorOpen ? editor : <>
    <TextInput {...input} accessibilityLabel="Search records" placeholder="Search records" value={query} onChangeText={setQuery} />
    <View style={styles.chips}>
      <Chip role="switch" title="Favorites" label="Show favorite records only" selected={favoritesOnly} onPress={() => setFavoritesOnly(!favoritesOnly)} />
      {([['folder', folders], ['tag', tags]] as const).map(([kind, names]) => names.map((name) => (
        <Chip key={`${kind}:${name}`} title={kind === 'folder' ? name : `#${name}`} label={`${labelFilter[kind] === name ? 'Clear' : 'Filter'} ${kind}: ${name}`} selected={labelFilter[kind] === name} onPress={() => setLabelFilter((current) => ({ ...current, [kind]: current[kind] === name ? undefined : name }))} />
      )))}
    </View>
    <View style={styles.listHeader}>
      <SectionLabel>{entries.length === snapshot.payload.entries.length ? 'All items' : `${entries.length} of ${snapshot.payload.entries.length} items`}</SectionLabel>
      <Button variant="primary" compact title="+  New item" label="New item" onPress={() => openEditor()} />
    </View>
    {entries.length === 0 ? <Card>
      <Text style={kit.muted}>No matching records.</Text>
      <Text style={kit.small}>{snapshot.payload.entries.length === 0 ? 'Add your first login or secure note with New item.' : 'Try a different search or clear the filters.'}</Text>
    </Card> : entries.map((entry) => {
      const revealed = revealedId === entry.id;
      const note = entry.kind === 'note';
      return (
        <View key={entry.id} style={kit.card}>
          <View style={styles.rowHead}>
            <Avatar name={entry.title} note={note} />
            <View style={styles.grow}>
              <Text accessibilityRole="header" numberOfLines={2} style={[kit.bodyStrong, styles.rowTitle]}>{entry.title}</Text>
              <Text numberOfLines={1} style={kit.small}>{note ? 'Secure note' : entry.username || 'No username'}</Text>
            </View>
            {entry.favorite ? <Badge tone="accent">★ Favorite</Badge> : null}
          </View>
          {entry.folder || entry.tags?.length ? <View style={styles.badges}>
            {entry.folder ? <Badge>{entry.folder}</Badge> : null}
            {(entry.tags ?? []).map((tag) => <Badge key={tag}>#{tag}</Badge>)}
          </View> : null}
          <View style={[styles.secret, { backgroundColor: c.surfaceMuted, borderColor: c.hairline }]}>
            <Text style={[kit.small, revealed && styles.mono]} selectable={false}>{note ? 'Body' : 'Password'}: {revealed ? (note ? entry.notes : entry.password) : '••••••••'}</Text>
          </View>
          <View style={styles.rowButtons}>
            <Button compact title={revealed ? 'Hide' : 'Reveal'} onPress={() => setRevealedId(revealed ? null : entry.id)} />
            {revealed && !note ? <Button compact title="Copy" onPress={() => { void clipboard.copy(entry.password).catch(() => setFormError('Unable to copy password')); }} /> : null}
            <Button compact title="Edit" onPress={() => openEditor(entry.id)} />
            <Button compact variant="dangerSubtle" title="Delete" onPress={() => Alert.alert(note ? 'Delete secure note?' : 'Delete login?', entry.title, [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deleteEntry(entry.id) }])} />
          </View>
        </View>
      );
    })}
  </>;

  const settingsTab = <>
    <SectionLabel>Account</SectionLabel>
    <Card>
      <NavRow title="Account" description="Sign in, authenticator and devices" onPress={() => router.push('/account')} />
      <NavRow title="Sync encrypted vault" description="Compare, upload or restore your encrypted snapshot" onPress={() => router.push('/sync')} />
    </Card>
    <SectionLabel>Vault</SectionLabel>
    <AutofillControls />
    <Card title="Folders and tags" description="Create labels in the record editor. Rename or remove them here, then save changes.">
      {folders.length === 0 && tags.length === 0 ? <Text style={kit.small}>No folders or tags yet.</Text> : null}
      {([['folder', folders], ['tag', tags]] as const).map(([kind, names]) => names.map((name) => (
        <View key={`${kind}:${name}`} style={[styles.labelRow, { borderColor: c.hairline }]}>
          <Text style={[kit.body, styles.grow]}>{kind === 'folder' ? 'Folder' : 'Tag'}: {name}</Text>
          <View style={styles.rowButtons}>
            <Button compact title="Rename" label={`Rename ${kind}: ${name}`} onPress={() => { setRenaming({ kind, name }); setLabelName(name); }} />
            <Button compact variant="dangerSubtle" title="Remove" label={`Remove ${kind}: ${name}`} onPress={() => editLabel(kind, name, null)} />
          </View>
        </View>
      )))}
      {renaming ? <View style={styles.field}>
        <FieldLabel>New label name</FieldLabel>
        <TextInput {...input} accessibilityLabel="New label name" value={labelName} onChangeText={setLabelName} maxLength={64} />
        <View style={styles.rowButtons}>
          <Button variant="primary" compact title="Apply label rename" onPress={() => editLabel(renaming.kind, renaming.name, labelName)} />
          <Button compact title="Cancel label rename" onPress={() => setRenaming(null)} />
        </View>
      </View> : null}
    </Card>
    <SectionLabel>Security</SectionLabel>
    <Card title="Change master password" description="Save changes first. Older backups may still need the old password; changing it does not revoke copied vaults.">
      <PasswordInput label="Current master password" value={currentMaster} onChangeText={setCurrentMaster} />
      <PasswordInput label="New master password" value={newMaster} onChangeText={setNewMaster} />
      <PasswordInput label="Confirm new master password" value={newMasterConfirmation} onChangeText={setNewMasterConfirmation} />
      <Button variant="primary" title="Change master password" onPress={() => {
        void changePassword(currentMaster, newMaster, newMasterConfirmation).finally(() => {
          setCurrentMaster('');
          setNewMaster('');
          setNewMasterConfirmation('');
        });
      }} />
    </Card>
    <Card title="Encrypted backup" description="Only encrypted data is exported. Save changes first. Your chosen storage provider may save it online.">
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
      <View style={[styles.divider, { backgroundColor: c.hairline }]} />
      {pendingRestore ? <Notice tone="warning">A backup file is selected. Enter its master password to restore it.</Notice> : null}
      <PasswordInput label="Backup master password" value={restorePassword} onChangeText={setRestorePassword} />
      <Button variant={pendingRestore ? 'primary' : 'secondary'} title={pendingRestore ? 'Restore selected backup' : 'Choose backup'} onPress={() => {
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
      {backupMessage ? <Notice alert tone="info">{backupMessage}</Notice> : null}
    </Card>
  </>;

  return (
    <Screen scrollRef={scroll} keyboardBehavior="height" scrollProps={{ accessibilityLabel: 'Vault record list and editor' }}>
      <View style={styles.header}>
        <BrandMark size={40} />
        <View style={styles.grow}>
          <Text style={kit.eyebrow}>PERSONAL PASSWORD</Text>
          <Text accessibilityRole="header" style={kit.pageTitle}>Your vault</Text>
        </View>
        <Button variant="secondary" compact title="Lock" label="Lock vault" onPress={lock} />
      </View>
      <View style={[styles.status, { backgroundColor: c.surface, borderColor: c.hairline }]}>
        <View style={[styles.dot, { backgroundColor: snapshot.dirty ? c.warning : c.accent }]} />
        <Text style={[kit.small, styles.grow]}>{snapshot.payload.entries.length} records · {snapshot.dirty ? 'Unsaved changes' : 'All changes saved'}</Text>
        <Action busy={busy} compact variant={snapshot.dirty ? 'primary' : 'secondary'} title={snapshot.dirty ? 'Save changes' : 'Saved'} onPress={() => { void save(); }} />
      </View>
      <Tabs tabs={tabs} value={tab} onChange={(next) => { setTab(next); if (next !== 'vault') setEditorOpen(false); }} />
      <Message error={error} />
      {!editorOpen ? <Message error={formError} /> : null}
      {tab === 'vault' ? vaultTab : null}
      {tab === 'security' ? <SecurityDashboard snapshot={snapshot} busy={busy} onEdit={openEditor} /> : null}
      {tab === 'settings' ? settingsTab : null}
    </Screen>
  );
}

function AutofillControls() {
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
    <Card title="Password autofill" right={<Badge tone={enabled ? 'accent' : 'neutral'}>{enabled ? 'On' : 'Off'}</Badge>} description={enabled ? 'Enabled. Android can suggest saved logins above the keyboard.' : 'Enable this app as Android’s autofill service to get login suggestions above the keyboard.'}>
      <Button variant={enabled ? 'secondary' : 'primary'} title={enabled ? 'Autofill settings' : 'Enable password autofill'} onPress={() => { void nativeAutofill.openSettings(); }} />
    </Card>
  );
}

function Loading() {
  const { dark, c, s } = usePalette();
  return (
    <SafeAreaView style={[s.safe, styles.loading]}>
      <BrandMark size={72} />
      <ActivityIndicator color={c.progress} accessibilityLabel="Loading vault" />
      <StatusBar style={dark ? 'light' : 'dark'} />
    </SafeAreaView>
  );
}

function CredentialShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const { s } = usePalette();
  return (
    <Screen centered>
      <View style={styles.brand}>
        <BrandMark size={72} />
        <Text style={s.eyebrow}>PERSONAL PASSWORD</Text>
        <Text accessibilityRole="header" style={[s.pageTitle, styles.center]}>{title}</Text>
        <Text style={[s.muted, styles.center]}>{subtitle}</Text>
      </View>
      <Card>{children}</Card>
      <Button variant="ghost" title="Account" onPress={() => router.push('/account')} />
    </Screen>
  );
}

function PasswordInput({ label, value, onChangeText }: { label: string; value: string; onChangeText(value: string): void }) {
  const input = useInputProps();
  return (
    <View style={styles.field}>
      <FieldLabel>{label}</FieldLabel>
      <TextInput
        {...input}
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        value={value}
        onChangeText={onChangeText}
      />
    </View>
  );
}

function Action({ busy, title, onPress, compact = false, variant = 'primary' }: { busy: boolean; title: string; onPress(): void; compact?: boolean; variant?: 'primary' | 'secondary' }) {
  const { c } = usePalette();
  return busy ? <ActivityIndicator style={styles.working} color={c.progress} accessibilityLabel="Working" /> : <Button variant={variant} compact={compact} title={title} onPress={onPress} />;
}

function Message({ error }: { error: string | null }) {
  const { c } = usePalette();
  return error ? <View style={[styles.message, { backgroundColor: c.errorSoft, borderLeftColor: c.error }]}><Text accessibilityRole="alert" style={[styles.messageText, { color: c.error }]}>{error}</Text></View> : null;
}

const styles = StyleSheet.create({
  grow: { flexGrow: 1, flexShrink: 1 },
  center: { textAlign: 'center' },
  loading: { alignItems: 'center', justifyContent: 'center', gap: 24 },
  brand: { alignItems: 'center', gap: 10, marginBottom: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, paddingLeft: 14, paddingRight: 6, paddingVertical: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  field: { gap: 8 },
  strength: { gap: 6 },
  switchRow: { minHeight: 48, gap: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  switch: { minHeight: 48, minWidth: 48 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTitle: { fontSize: 17 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  secret: { borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10 },
  mono: { fontFamily: Platform.OS === 'android' ? 'monospace' : 'Menlo' },
  rowButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  labelRow: { gap: 8, paddingTop: 12, borderTopWidth: 1 },
  divider: { height: 1 },
  working: { minHeight: 48, minWidth: 48 },
  message: { borderRadius: 12, borderLeftWidth: 4, paddingHorizontal: 14, paddingVertical: 12 },
  messageText: { fontSize: 15, lineHeight: 22 },
});
