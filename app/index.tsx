import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, AppState, Keyboard, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { ActivityTextInput as TextInput } from '../src/ui/activity-text-input';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { radius, size, space, type } from '../src/ui/theme';
import { haptics } from '../src/ui/haptics';
import { AppBar, Avatar, Badge, Banner, BrandMark, Button, Card, Chip, Divider, Fab, FieldLabel, Icon, IconButton, ListItem, NavigationBar, Screen, SectionHeader, SegmentedControl, Skeleton, Snackbar, StateView, StrengthMeter, animateNext, themed, useInputProps, usePalette } from '../src/ui/kit';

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
const CLIPBOARD_SECONDS = 20;

export default function VaultScreen() {
  const { snapshot, busy, error, create, unlock, save, addEntry, updateEntry, deleteEntry, changePassword, exportBackup, previewBackup, restoreBackup, lock, pendingRestore, setPendingRestore } = useVaultSession();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [autofillAuthPending, setAutofillAuthPending] = useState(() => nativeAutofill.hasPendingAuthentication());
  const previousStatus = useRef(snapshot.status);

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

  useEffect(() => {
    if (snapshot.status === 'unlocked' && (previousStatus.current === 'locked' || previousStatus.current === 'no-vault')) haptics.success();
    previousStatus.current = snapshot.status;
  }, [snapshot.status]);

  useEffect(() => {
    if (error && snapshot.status !== 'unlocked') haptics.error();
  }, [error, snapshot.status]);

  if (snapshot.status === 'starting') return <Loading />;
  if (snapshot.status === 'no-vault') {
    return (
      <CredentialShell icon="shield-key-outline" title="Create your vault" subtitle="If you lose your master password, your vault cannot be recovered. Store it safely.">
        <PasswordInput label="Master password" value={password} onChangeText={setPassword} />
        <PasswordInput label="Confirm password" value={confirmation} onChangeText={setConfirmation} />
        {password ? <PasswordStrength password={password} /> : null}
        <Message error={error} />
        <Action busy={busy} title="Create vault" onPress={() => {
          void create(password, confirmation).finally(() => { setPassword(''); setConfirmation(''); });
        }} />
      </CredentialShell>
    );
  }
  if (snapshot.status === 'locked') {
    return (
      <CredentialShell icon="lock-outline" title={autofillAuthPending ? 'Unlock to fill login' : 'Vault locked'} subtitle={autofillAuthPending ? 'Unlock Personal Password to return a login suggestion.' : 'Enter master password to open saved logins.'}>
        <PasswordInput label="Master password" value={password} onChangeText={setPassword} />
        <Message error={error} />
        <Action busy={busy} title="Unlock" onPress={() => {
          void unlock(password).finally(() => setPassword(''));
        }} />
        {autofillAuthPending ? <Button variant="text" title="Cancel autofill" onPress={() => { nativeAutofill.cancelAuthentication(); setAutofillAuthPending(false); }} /> : null}
      </CredentialShell>
    );
  }
  return <VaultUnlocked snapshot={snapshot} busy={busy} error={error} save={save} addEntry={addEntry} updateEntry={updateEntry} deleteEntry={deleteEntry} changePassword={changePassword} exportBackup={exportBackup} previewBackup={previewBackup} restoreBackup={restoreBackup} lock={lock} pendingRestore={pendingRestore} setPendingRestore={setPendingRestore} />;
}

type FormState = RecordInput;
type Tab = 'vault' | 'security' | 'settings';
const emptyForm: FormState = { title: '', username: '', password: '', url: '', notes: '', favorite: false };
const navItems = [
  { key: 'vault', title: 'Vault', icon: 'key-outline', activeIcon: 'key' },
  { key: 'security', title: 'Security', icon: 'shield-outline', activeIcon: 'shield-check' },
  { key: 'settings', title: 'Settings', icon: 'cog-outline', activeIcon: 'cog' },
] as const;
const kinds = [{ key: 'login', title: 'Login', icon: 'form-textbox-password' }, { key: 'note', title: 'Secure note', icon: 'note-text-outline' }] as const;

function useKeyboardVisible() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return visible;
}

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
  const st = useStyles();
  const input = useInputProps();
  const notesInput = useInputProps(true);
  const keyboardVisible = useKeyboardVisible();
  const [query, setQuery] = useState('');
  const scroll = useRef<ScrollView>(null);
  const { backupMessage, setBackupMessage, changeLabel } = useVaultSession();
  const [tab, setTab] = useState<Tab>(() => pendingRestore || backupMessage ? 'settings' : 'vault');
  const [editorOpen, setEditorOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [showEditorPassword, setShowEditorPassword] = useState(false);
  const [currentMaster, setCurrentMaster] = useState('');
  const [newMaster, setNewMaster] = useState('');
  const [newMasterConfirmation, setNewMasterConfirmation] = useState('');
  const [restorePassword, setRestorePassword] = useState('');
  const [labelFilter, setLabelFilter] = useState<{ folder?: string; tag?: string }>({});
  const [renaming, setRenaming] = useState<{ kind: 'folder' | 'tag'; name: string } | null>(null);
  const [labelName, setLabelName] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedAt, setCopiedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const strength = useMemo(() => form.kind === 'note' ? null : estimatePasswordStrength(form.password), [form.kind, form.password]);
  const entries = filterEntries(snapshot.payload.entries, query, favoritesOnly, labelFilter);
  const folders = [...new Set(snapshot.payload.entries.flatMap((entry) => entry.folder ? [entry.folder] : []))].sort();
  const tags = [...new Set(snapshot.payload.entries.flatMap((entry) => entry.tags ?? []))].sort();
  const noun = form.kind === 'note' ? 'secure note' : 'login';
  const filtering = query !== '' || favoritesOnly || !!labelFilter.folder || !!labelFilter.tag;
  const clipboardSeconds = copiedAt === null ? 0 : Math.max(0, CLIPBOARD_SECONDS - Math.floor((now - copiedAt) / 1000));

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
  useEffect(() => {
    if (copiedAt === null) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [copiedAt]);
  useEffect(() => {
    if (copiedAt !== null && clipboardSeconds === 0) setCopiedAt(null);
  }, [copiedAt, clipboardSeconds]);

  const changeTab = (next: Tab) => {
    animateNext();
    setTab(next);
    if (next !== 'vault') setEditorOpen(false);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  const openEditor = (id?: string) => {
    const entry = id ? snapshot.payload.entries.find((candidate) => candidate.id === id) : undefined;
    if (id && !entry) return;
    animateNext();
    setEditingId(entry ? entry.id : null);
    setForm(entry ?? emptyForm);
    setTagsText((entry?.tags ?? []).join(', '));
    setFormError(null);
    setShowEditorPassword(false);
    setTab('vault');
    setEditorOpen(true);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  const closeEditor = () => {
    animateNext();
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
      animateNext();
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

  const copy = (secret: string) => {
    void clipboard.copy(secret).then(() => {
      haptics.success();
      setNow(Date.now());
      setCopiedAt(Date.now());
    }).catch(() => setFormError('Unable to copy password'));
  };

  const editor = (
    <Card>
      <View style={st.editorHeader}>
        <IconButton icon="close" label={editingId ? 'Cancel edit' : 'Cancel'} onPress={closeEditor} />
        <Text accessibilityRole="header" style={[kit.title, st.grow]}>{`${editingId ? 'Edit' : 'Add'} ${noun}`}</Text>
      </View>
      {!editingId ? <SegmentedControl options={kinds} value={form.kind === 'note' ? 'note' : 'login'} onChange={(kind) => {
        if ((form.kind === 'note') === (kind === 'note')) return;
        setForm((current) => ({ ...current, kind, username: '', password: '', url: '' }));
      }} /> : null}
      {(['title', 'username', 'password', 'url', 'notes'] as const).filter((field) => form.kind !== 'note' || field === 'title' || field === 'notes').map((field) => (
        <View key={field} style={st.field}>
          <FieldLabel>{field === 'url' ? 'Website' : field === 'notes' && form.kind === 'note' ? 'Note body' : field[0].toUpperCase() + field.slice(1)}</FieldLabel>
          {field === 'password' ? <View style={st.inputRow}>
            <TextInput
              style={st.inputInner}
              placeholderTextColor={c.border}
              selectionColor={c.primary}
              accessibilityLabel="password"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Password"
              secureTextEntry={!showEditorPassword}
              value={form.password}
              onChangeText={(value) => setForm((current) => ({ ...current, password: value }))}
            />
            <IconButton icon={showEditorPassword ? 'eye-off-outline' : 'eye-outline'} label={showEditorPassword ? 'Hide password' : 'Show password'} onPress={() => setShowEditorPassword(!showEditorPassword)} />
          </View> : <TextInput
            {...(field === 'notes' ? notesInput : input)}
            accessibilityLabel={form.kind === 'note' && field === 'notes' ? 'Note body' : field}
            autoCapitalize="none"
            autoCorrect={false}
            multiline={field === 'notes'}
            keyboardType={field === 'url' ? 'url' : field === 'username' ? 'email-address' : 'default'}
            placeholder={form.kind === 'note' && field === 'notes' ? 'Note body' : field === 'url' ? 'https://example.com' : field[0].toUpperCase() + field.slice(1)}
            value={form[field]}
            onChangeText={(value) => setForm((current) => ({ ...current, [field]: value }))}
          />}
          {field === 'password' ? <Button variant="tonal" icon="dice-multiple-outline" title="Generate password" onPress={() => { void makePassword(); }} /> : null}
          {field === 'password' && strength ? <View style={st.field}>
            <StrengthMeter score={strength.score} label={strength.label} />
            {strength.warning ? <Text style={kit.bodySmall}>{strength.warning}</Text> : null}
            {strength.suggestions.map((suggestion) => <Text key={suggestion} style={kit.bodySmall}>{suggestion}</Text>)}
            <Text style={kit.caption}>Local estimate, not a guarantee.{strength.limited ? ' Uses the first 256 characters.' : ''}</Text>
          </View> : null}
        </View>
      ))}
      <View style={st.field}>
        <FieldLabel>Folder (optional)</FieldLabel>
        <TextInput {...input} accessibilityLabel="Folder" placeholder="Folder (optional)" value={form.folder ?? ''} onChangeText={(folder) => setForm((current) => ({ ...current, folder }))} maxLength={64} />
      </View>
      <View style={st.field}>
        <FieldLabel>Tags, separated by commas</FieldLabel>
        <TextInput {...input} accessibilityLabel="Tags" placeholder="Tags, separated by commas" value={tagsText} onChangeText={setTagsText} />
      </View>
      <ListItem icon={form.favorite ? 'star' : 'star-outline'} title="Favorite" supporting="Show it under the Favorites filter" trailing={<Switch accessibilityLabel="Favorite record" trackColor={{ false: c.surfaceContainerHigh, true: c.primary }} thumbColor={form.favorite ? c.onPrimary : c.outline} value={form.favorite} onValueChange={(favorite) => setForm((current) => ({ ...current, favorite }))} />} />
      <Message error={formError} />
      <Button variant="filled" icon="check" title={`${editingId ? 'Update' : 'Add'} ${noun}`} onPress={submit} />
    </Card>
  );

  const vaultTab = editorOpen ? editor : <>
    <View style={st.inputRow}>
      <Icon name="magnify" style={st.searchIcon} />
      <TextInput style={st.inputInner} placeholderTextColor={c.border} selectionColor={c.primary} accessibilityLabel="Search records" placeholder="Search records" value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} />
      {query ? <IconButton icon="close" label="Clear search" onPress={() => setQuery('')} /> : null}
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chips} keyboardShouldPersistTaps="handled">
      <Chip role="switch" icon="star-outline" title="Favorites" label="Show favorite records only" selected={favoritesOnly} onPress={() => setFavoritesOnly(!favoritesOnly)} />
      {([['folder', folders], ['tag', tags]] as const).map(([kind, names]) => names.map((name) => (
        <Chip key={`${kind}:${name}`} icon={kind === 'folder' ? 'folder-outline' : 'tag-outline'} title={name} label={`${labelFilter[kind] === name ? 'Clear' : 'Filter'} ${kind}: ${name}`} selected={labelFilter[kind] === name} onPress={() => setLabelFilter((current) => ({ ...current, [kind]: current[kind] === name ? undefined : name }))} />
      )))}
    </ScrollView>
    <Text style={[kit.caption, st.count]}>{filtering ? `${entries.length} of ${snapshot.payload.entries.length} items` : `${snapshot.payload.entries.length} ${snapshot.payload.entries.length === 1 ? 'item' : 'items'}`}</Text>
    {entries.length === 0 ? <Card>
      <StateView icon={snapshot.payload.entries.length === 0 ? 'key-plus' : 'magnify-close'} title="No matching records." message={snapshot.payload.entries.length === 0 ? 'Add your first login or secure note with New item.' : 'Try another search or clear the filters.'} />
    </Card> : <View style={st.list}>
      {entries.map((entry, index) => {
        const expanded = expandedId === entry.id;
        const revealed = revealedId === entry.id;
        const note = entry.kind === 'note';
        const subtitle = note ? 'Secure note' : entry.username || 'No username';
        return (
          <View key={entry.id}>
            {index > 0 ? <Divider /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${entry.title}, ${subtitle}${entry.favorite ? ', favorite' : ''}`}
              accessibilityState={{ expanded }}
              onPress={() => { animateNext(); setExpandedId(expanded ? null : entry.id); if (expanded) setRevealedId(null); }}
              style={({ pressed }) => [st.row, pressed && { backgroundColor: c.statePressed }]}>
              <Avatar name={entry.title} icon={note ? 'note-text-outline' : undefined} />
              <View style={st.grow}>
                <Text accessibilityRole="header" numberOfLines={1} style={kit.title}>{entry.title}</Text>
                <Text numberOfLines={1} style={kit.bodySmall}>{subtitle}</Text>
              </View>
              {entry.favorite ? <Icon name="star" small color={c.primary} /> : null}
              <Icon name={expanded ? 'chevron-up' : 'chevron-down'} />
            </Pressable>
            {expanded ? <View style={st.detail}>
              {entry.folder || entry.tags?.length ? <View style={st.badges}>
                {entry.folder ? <Badge icon="folder-outline">{entry.folder}</Badge> : null}
                {(entry.tags ?? []).map((tag) => <Badge key={tag} icon="tag-outline">{tag}</Badge>)}
              </View> : null}
              {!note && entry.url ? <Text numberOfLines={1} style={kit.bodySmall}>{entry.url}</Text> : null}
              <View style={st.secret}>
                <View style={st.grow}>
                  <Text style={kit.caption}>{note ? 'Body' : 'Password'}</Text>
                  <Text selectable={false} style={revealed ? kit.mono : kit.body}>{revealed ? (note ? entry.notes : entry.password) : '••••••••••'}</Text>
                </View>
                <IconButton icon={revealed ? 'eye-off-outline' : 'eye-outline'} label={revealed ? 'Hide' : 'Reveal'} onPress={() => setRevealedId(revealed ? null : entry.id)} />
                {revealed && !note ? <IconButton icon="content-copy" label="Copy" onPress={() => copy(entry.password)} /> : null}
              </View>
              <View style={st.actions}>
                <Button compact icon="pencil-outline" title="Edit" onPress={() => openEditor(entry.id)} />
                <Button compact variant="dangerText" icon="delete-outline" title="Delete" onPress={() => Alert.alert(note ? 'Delete secure note?' : 'Delete login?', entry.title, [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deleteEntry(entry.id) }])} />
              </View>
            </View> : null}
          </View>
        );
      })}
    </View>}
  </>;

  const settingsTab = <>
    <SectionHeader>Account and sync</SectionHeader>
    <View style={st.list}>
      <ListItem icon="account-circle-outline" title="Account" supporting="Sign in, authenticator and devices" onPress={() => router.push('/account')} />
      <Divider />
      <ListItem icon="cloud-sync-outline" title="Sync encrypted vault" supporting="Compare, upload or restore your encrypted snapshot" onPress={() => router.push('/sync')} />
    </View>
    <SectionHeader>Vault</SectionHeader>
    <AutofillControls />
    <Card icon="folder-outline" title="Folders and tags" description="Create labels in the record editor. Rename or remove them here, then save changes.">
      {folders.length === 0 && tags.length === 0 ? <Text style={kit.bodySmall}>No folders or tags yet.</Text> : null}
      {([['folder', folders], ['tag', tags]] as const).map(([kind, names]) => names.map((name) => (
        <View key={`${kind}:${name}`} style={st.labelRow}>
          <Icon name={kind === 'folder' ? 'folder-outline' : 'tag-outline'} small />
          <Text numberOfLines={1} style={[kit.body, st.grow]}>{kind === 'folder' ? 'Folder' : 'Tag'}: {name}</Text>
          <IconButton icon="pencil-outline" label={`Rename ${kind}: ${name}`} onPress={() => { setRenaming({ kind, name }); setLabelName(name); }} />
          <IconButton icon="delete-outline" color={c.error} label={`Remove ${kind}: ${name}`} onPress={() => editLabel(kind, name, null)} />
        </View>
      )))}
      {renaming ? <View style={st.field}>
        <FieldLabel>New label name</FieldLabel>
        <TextInput {...input} accessibilityLabel="New label name" value={labelName} onChangeText={setLabelName} maxLength={64} />
        <View style={st.actions}>
          <Button variant="filled" compact title="Apply label rename" onPress={() => editLabel(renaming.kind, renaming.name, labelName)} />
          <Button variant="text" compact title="Cancel label rename" onPress={() => setRenaming(null)} />
        </View>
      </View> : null}
    </Card>
    <SectionHeader>Security</SectionHeader>
    <Card icon="form-textbox-password" title="Change master password" description="Save changes first. Older backups may still need the old password; changing it does not revoke copied vaults.">
      <PasswordInput label="Current master password" value={currentMaster} onChangeText={setCurrentMaster} />
      <PasswordInput label="New master password" value={newMaster} onChangeText={setNewMaster} />
      <PasswordInput label="Confirm new master password" value={newMasterConfirmation} onChangeText={setNewMasterConfirmation} />
      {newMaster ? <PasswordStrength password={newMaster} /> : null}
      <Button variant="filled" title="Change master password" onPress={() => {
        void changePassword(currentMaster, newMaster, newMasterConfirmation).finally(() => {
          setCurrentMaster('');
          setNewMaster('');
          setNewMasterConfirmation('');
        });
      }} />
    </Card>
    <Card icon="database-lock-outline" title="Encrypted backup" description="Only encrypted data is exported. Save changes first. Your chosen storage provider may save it online.">
      <Button icon="tray-arrow-up" title="Export backup" onPress={() => {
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
      <Divider />
      {pendingRestore ? <Banner tone="warning" text="A backup file is selected. Enter its master password to restore it." /> : null}
      <PasswordInput label="Backup master password" value={restorePassword} onChangeText={setRestorePassword} />
      <Button variant={pendingRestore ? 'filled' : 'outlined'} icon="tray-arrow-down" title={pendingRestore ? 'Restore selected backup' : 'Choose backup'} onPress={() => {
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
      {pendingRestore ? <Button variant="text" title="Discard selected backup" onPress={() => setPendingRestore(null)} /> : null}
      {backupMessage ? <Banner alert text={backupMessage} /> : null}
    </Card>
    <View style={st.trust}>
      <Icon name="shield-lock-outline" small />
      <Text style={[kit.caption, st.grow]}>Encrypted on this device with Argon2id and AES-GCM. Sync only ever sends encrypted data.</Text>
    </View>
  </>;

  const header = <AppBar
    leading={<View style={st.brand}><BrandMark /></View>}
    title={navItems.find((item) => item.key === tab)?.title}
    actions={<IconButton icon="lock-outline" label="Lock vault" onPress={lock} />}
  />;

  return (
    <Screen
      scrollRef={scroll}
      keyboardBehavior="height"
      scrollProps={{ accessibilityLabel: 'Vault record list and editor' }}
      header={header}
      footer={keyboardVisible ? null : <NavigationBar items={navItems} value={tab} onChange={changeTab} />}
      overlay={<>
        {tab === 'vault' && !editorOpen && !keyboardVisible && copiedAt === null ? <Fab icon="plus" title="New item" onPress={() => openEditor()} /> : null}
        <Snackbar message={copiedAt === null ? null : 'Password copied'} detail={`Clipboard clears in ${clipboardSeconds}s`} action={<Button variant="text" compact title="Hide" label="Hide copy notice" onPress={() => setCopiedAt(null)} />} />
      </>}>
      <View style={[st.status, snapshot.dirty && { backgroundColor: c.warningContainer }]}>
        <Icon name={snapshot.dirty ? 'content-save-alert-outline' : 'cloud-check-outline'} small color={snapshot.dirty ? c.warning : c.success} />
        <Text style={[kit.bodySmall, kit.onSurface, st.statusText]}>{snapshot.payload.entries.length} records · {snapshot.dirty ? 'Unsaved changes' : 'All changes saved'}</Text>
        <Action busy={busy} compact variant={snapshot.dirty ? 'filled' : 'text'} title={snapshot.dirty ? 'Save changes' : 'Saved'} onPress={() => { void save(); }} />
      </View>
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
    <Card icon="auto-fix" title="Password autofill" right={<Badge tone={enabled ? 'success' : 'neutral'} icon={enabled ? 'check' : 'minus'}>{enabled ? 'On' : 'Off'}</Badge>} description={enabled ? 'Enabled. Android can suggest saved logins above the keyboard.' : 'Enable this app as Android’s autofill service to get login suggestions above the keyboard.'}>
      <Button variant={enabled ? 'outlined' : 'filled'} title={enabled ? 'Autofill settings' : 'Enable password autofill'} onPress={() => { void nativeAutofill.openSettings(); }} />
    </Card>
  );
}

function Loading() {
  const { dark, c, s } = usePalette();
  const st = useStyles();
  return (
    <SafeAreaView style={[s.safe, st.loading]}>
      <BrandMark large />
      <View style={st.skeleton}>
        <Skeleton width="60%" height={type.headline.lineHeight} />
        <Skeleton width="80%" />
        <Skeleton height={size.touch} />
      </View>
      <ActivityIndicator color={c.progress} accessibilityLabel="Loading vault" />
      <StatusBar style={dark ? 'light' : 'dark'} />
    </SafeAreaView>
  );
}

function CredentialShell({ icon, title, subtitle, children }: { icon: 'lock-outline' | 'shield-key-outline'; title: string; subtitle: string; children: ReactNode }) {
  const { s } = usePalette();
  const st = useStyles();
  return (
    <Screen centered>
      <View style={st.hero}>
        <BrandMark large />
        <Text style={[s.caption, st.wordmark]}>PERSONAL PASSWORD</Text>
        <Text accessibilityRole="header" style={[s.headline, st.center]}>{title}</Text>
        <Text style={[s.supporting, st.center]}>{subtitle}</Text>
      </View>
      <Card>{children}</Card>
      <View style={st.trustCentered}>
        <Icon name={icon} small />
        <Text style={[s.caption, st.center]}>Argon2id and AES-GCM encryption, on this device</Text>
      </View>
      <Button variant="text" icon="account-circle-outline" title="Account" onPress={() => router.push('/account')} />
    </Screen>
  );
}

function PasswordInput({ label, value, onChangeText }: { label: string; value: string; onChangeText(value: string): void }) {
  const { c } = usePalette();
  const st = useStyles();
  const [visible, setVisible] = useState(false);
  return (
    <View style={st.field}>
      <FieldLabel>{label}</FieldLabel>
      <View style={st.inputRow}>
        <TextInput
          style={st.inputInner}
          placeholderTextColor={c.border}
          selectionColor={c.primary}
          accessibilityLabel={label}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={!visible}
          value={value}
          onChangeText={onChangeText}
        />
        <IconButton icon={visible ? 'eye-off-outline' : 'eye-outline'} label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`} onPress={() => setVisible(!visible)} />
      </View>
    </View>
  );
}

function PasswordStrength({ password }: { password: string }) {
  const strength = useMemo(() => estimatePasswordStrength(password), [password]);
  return strength ? <StrengthMeter score={strength.score} label={strength.label} /> : null;
}

function Action({ busy, title, onPress, compact = false, variant = 'filled' }: { busy: boolean; title: string; onPress(): void; compact?: boolean; variant?: 'filled' | 'text' }) {
  const { c } = usePalette();
  const st = useStyles();
  return busy ? <ActivityIndicator style={st.working} color={c.progress} accessibilityLabel="Working" /> : <Button variant={variant} compact={compact} icon={variant === 'text' ? 'check' : undefined} title={title} onPress={onPress} />;
}

function Message({ error }: { error: string | null }) {
  const { c } = usePalette();
  return error ? <Banner alert tone="error" textColor={c.error} text={error} /> : null;
}

const useStyles = themed((c) => ({
  grow: { flexGrow: 1, flexShrink: 1 },
  center: { textAlign: 'center' },
  loading: { alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.lg },
  skeleton: { width: '100%', maxWidth: size.formMax - space.xxl, alignItems: 'center', gap: space.md },
  hero: { alignItems: 'center', gap: space.sm, paddingBottom: space.md },
  wordmark: { letterSpacing: 2, color: c.primary, paddingTop: space.sm },
  trust: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.sm, paddingTop: space.sm },
  trustCentered: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.md },
  brand: { paddingLeft: space.sm, paddingRight: space.xs },
  statusText: { flexGrow: 1, flexShrink: 1, flexBasis: size.touch * 3 },
  status: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, minHeight: size.touch + space.sm, borderRadius: radius.md, paddingLeft: space.md, paddingRight: space.xs, backgroundColor: c.surfaceContainerLow },
  field: { gap: space.sm },
  inputRow: { flexDirection: 'row', alignItems: 'center', minHeight: size.touch + space.xs, borderRadius: radius.sm, borderWidth: 1, borderColor: c.outline, backgroundColor: c.input, paddingRight: space.xs },
  inputInner: { ...type.body, flex: 1, color: c.onSurface, minHeight: size.touch, paddingHorizontal: space.md, paddingVertical: space.sm },
  searchIcon: { paddingLeft: space.md },
  chips: { gap: space.sm, paddingVertical: space.xs },
  count: { paddingHorizontal: space.xs },
  list: { backgroundColor: c.surfaceContainerLowest, borderRadius: radius.lg, borderWidth: 1, borderColor: c.outlineVariant, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touch + space.md + space.xs, paddingHorizontal: space.md, paddingVertical: space.sm },
  detail: { gap: space.md, paddingHorizontal: space.md, paddingBottom: space.md },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  secret: { flexDirection: 'row', alignItems: 'center', gap: space.xs, borderRadius: radius.md, backgroundColor: c.surfaceContainerLow, paddingLeft: space.md, paddingRight: space.xs, paddingVertical: space.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  editorHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginLeft: -space.sm, marginTop: -space.sm },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  working: { minHeight: size.touch, minWidth: size.touch },
}));
