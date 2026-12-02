import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, AppState, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { ActivityTextInput as TextInput } from '../src/ui/activity-text-input';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { radius, size, space, type } from '../src/ui/theme';
import { haptics } from '../src/ui/haptics';
import { Badge, Banner, BrandMark, Button, Card, Chip, FieldLabel, Fab, Footnote, Group, Icon, IconButton, ListItem, Monogram, NavigationBar, PageHeader, Screen, SectionHeader, SegmentedControl, Snackbar, StateView, StrengthMeter, animateNext, themed, useInputProps, usePalette } from '../src/ui/kit';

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
      <CredentialShell title="Create your vault" subtitle="Choose a master password. It encrypts everything you store here and can't be recovered if you forget it.">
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
      <CredentialShell title={autofillAuthPending ? 'Unlock to fill login' : 'Vault locked'} subtitle={autofillAuthPending ? 'Unlock to send the login back to the app that asked for it.' : 'Enter your master password to continue.'}>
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
const kinds = [{ key: 'login', title: 'Login' }, { key: 'note', title: 'Secure note' }] as const;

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
  const { dark, c, s: kit } = usePalette();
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
  const [masterOpen, setMasterOpen] = useState(false);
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

  const fieldName = (field: 'title' | 'username' | 'password' | 'url' | 'notes') => field === 'url' ? 'Website' : field === 'notes' && form.kind === 'note' ? 'Note' : field[0].toUpperCase() + field.slice(1);

  const editor = <>
    <PageHeader title={`${editingId ? 'Edit' : 'New'} ${noun}`} right={<IconButton icon="close" label={editingId ? 'Cancel edit' : 'Cancel'} onPress={closeEditor} />} />
    {!editingId ? <SegmentedControl options={kinds} value={form.kind === 'note' ? 'note' : 'login'} onChange={(kind) => {
      if ((form.kind === 'note') === (kind === 'note')) return;
      setForm((current) => ({ ...current, kind, username: '', password: '', url: '' }));
    }} /> : null}
    <Card>
      {(['title', 'username', 'password', 'url', 'notes'] as const).filter((field) => form.kind !== 'note' || field === 'title' || field === 'notes').map((field) => (
        <View key={field} style={st.field}>
          <FieldLabel>{fieldName(field)}</FieldLabel>
          {field === 'password' ? <>
            <InputRow>
              <TextInput
                style={st.inputInner}
                placeholderTextColor={c.border}
                selectionColor={c.accent}
                accessibilityLabel="password"
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="Password"
                secureTextEntry={!showEditorPassword}
                value={form.password}
                onChangeText={(value) => setForm((current) => ({ ...current, password: value }))}
              />
              <IconButton icon={showEditorPassword ? 'eye-off-outline' : 'eye-outline'} label={showEditorPassword ? 'Hide password' : 'Show password'} onPress={() => setShowEditorPassword(!showEditorPassword)} />
            </InputRow>
            <Button variant="text" compact icon="dice-multiple-outline" title="Generate password" style={st.start} onPress={() => { void makePassword(); }} />
            {strength ? <View style={st.field}>
              <StrengthMeter score={strength.score} label={strength.label} />
              {strength.warning ? <Text style={kit.footnote}>{strength.warning}</Text> : null}
              {strength.suggestions.map((suggestion) => <Text key={suggestion} style={kit.footnote}>{suggestion}</Text>)}
              <Text style={kit.footnote}>Estimated on this device. Not a guarantee.{strength.limited ? ' Only the first 256 characters are checked.' : ''}</Text>
            </View> : null}
          </> : <TextInput
            {...(field === 'notes' ? notesInput : input)}
            accessibilityLabel={form.kind === 'note' && field === 'notes' ? 'Note body' : field}
            autoCapitalize="none"
            autoCorrect={false}
            multiline={field === 'notes'}
            keyboardType={field === 'url' ? 'url' : field === 'username' ? 'email-address' : 'default'}
            placeholder={form.kind === 'note' && field === 'notes' ? 'Write something private' : field === 'url' ? 'example.com' : field === 'title' ? (form.kind === 'note' ? 'Wi-Fi details' : 'Bank, email, work…') : field === 'notes' ? 'Optional' : 'name@example.com'}
            value={form[field]}
            onChangeText={(value) => setForm((current) => ({ ...current, [field]: value }))}
          />}
        </View>
      ))}
    </Card>
    <Group header="Organize">
      <View style={st.groupForm}>
        <View style={st.field}>
          <FieldLabel>Folder</FieldLabel>
          <TextInput {...input} accessibilityLabel="Folder" placeholder="None" value={form.folder ?? ''} onChangeText={(folder) => setForm((current) => ({ ...current, folder }))} maxLength={64} />
        </View>
        <View style={st.field}>
          <FieldLabel>Tags</FieldLabel>
          <TextInput {...input} accessibilityLabel="Tags" placeholder="Separate with commas" value={tagsText} onChangeText={setTagsText} />
        </View>
      </View>
      <ListItem icon={form.favorite ? 'star' : 'star-outline'} title="Favorite" trailing={<Switch accessibilityLabel="Favorite record" trackColor={{ false: c.outline, true: c.accent }} thumbColor={dark ? c.text : c.surface} value={form.favorite} onValueChange={(favorite) => setForm((current) => ({ ...current, favorite }))} />} />
    </Group>
    <Message error={formError} />
    <Button variant="filled" title={`${editingId ? 'Save' : 'Add'} ${noun}`} onPress={submit} />
  </>;

  const total = snapshot.payload.entries.length;
  const headerActions = <View style={st.headerActions}>
    {busy ? <ActivityIndicator style={st.working} color={c.progress} accessibilityLabel="Working" /> : snapshot.dirty ? <Button variant="filled" compact title="Save changes" onPress={() => { void save(); }} /> : <SaveState title="Saved" />}
    <IconButton icon="lock-outline" label="Lock vault" onPress={lock} />
  </View>;

  const vaultTab = <>
    <PageHeader title="Vault" description={total === 0 ? undefined : `${filtering ? `${entries.length} of ${total}` : total} ${total === 1 && !filtering ? 'item' : 'items'}${snapshot.dirty ? ' · Unsaved changes' : ''}`} right={headerActions} />
    <Message error={error} />
    <Message error={formError} />
    {total > 0 ? <>
    <InputRow>
      <Icon name="magnify" style={st.searchIcon} />
      <TextInput style={st.inputInner} placeholderTextColor={c.border} selectionColor={c.accent} accessibilityLabel="Search records" placeholder="Search" value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} />
      {query ? <IconButton icon="close-circle" label="Clear search" onPress={() => setQuery('')} /> : null}
    </InputRow>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.chipStrip} contentContainerStyle={st.chips} keyboardShouldPersistTaps="handled">
      <Chip role="switch" icon={favoritesOnly ? 'star' : 'star-outline'} title="Favorites" label="Show favorite records only" selected={favoritesOnly} onPress={() => setFavoritesOnly(!favoritesOnly)} />
      {([['folder', folders], ['tag', tags]] as const).map(([kind, names]) => names.map((name) => (
        <Chip key={`${kind}:${name}`} icon={kind === 'folder' ? 'folder-outline' : 'pound'} title={name} label={`${labelFilter[kind] === name ? 'Clear' : 'Filter'} ${kind}: ${name}`} selected={labelFilter[kind] === name} onPress={() => setLabelFilter((current) => ({ ...current, [kind]: current[kind] === name ? undefined : name }))} />
      )))}
    </ScrollView>
    </> : null}
    {entries.length === 0 ? (total === 0
      ? <StateView icon="key-outline" title="Your vault is empty" message="Logins and secure notes you add are encrypted and stay on this device." action={<Button variant="filled" compact icon="plus" title="Add a login" onPress={() => openEditor()} />} />
      : <StateView icon="magnify" title="No matching records." message="Try a different search or clear the filters." action={<Button variant="text" compact title="Clear filters" onPress={() => { setQuery(''); setFavoritesOnly(false); setLabelFilter({}); }} />} />)
      : <View style={kit.groupBody}>
        {entries.map((entry, index) => {
          const expanded = expandedId === entry.id;
          const revealed = revealedId === entry.id;
          const note = entry.kind === 'note';
          const subtitle = note ? 'Secure note' : entry.username || 'No username';
          return (
            <View key={entry.id}>
              {index > 0 ? <View style={st.rowSeparator} /> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${entry.title}, ${subtitle}${entry.favorite ? ', favorite' : ''}`}
                accessibilityState={{ expanded }}
                onPress={() => { animateNext(); setExpandedId(expanded ? null : entry.id); if (expanded) setRevealedId(null); }}
                style={({ pressed }) => [st.row, pressed && { backgroundColor: c.fillPressed }]}>
                <Monogram name={entry.title} icon={note ? 'note-text-outline' : undefined} />
                <View style={st.grow}>
                  <Text numberOfLines={1} style={kit.bodyStrong}>{entry.title}</Text>
                  <Text numberOfLines={1} style={kit.footnote}>{subtitle}</Text>
                </View>
                {entry.favorite ? <Icon name="star" small color={c.warning} /> : null}
                <Icon name={expanded ? 'chevron-up' : 'chevron-down'} small color={c.outline} />
              </Pressable>
              {expanded ? <View style={st.detail}>
                <View style={st.secret}>
                  <View style={st.secretText}>
                    <Text style={kit.footnote}>{note ? 'Note' : 'Password'}</Text>
                    <Text selectable={false} style={revealed ? kit.mono : kit.body}>{revealed ? (note ? entry.notes : entry.password) : '••••••••••••'}</Text>
                  </View>
                  <IconButton icon={revealed ? 'eye-off-outline' : 'eye-outline'} label={revealed ? 'Hide' : 'Reveal'} onPress={() => setRevealedId(revealed ? null : entry.id)} />
                  {revealed && !note ? <IconButton icon="content-copy" label="Copy" onPress={() => copy(entry.password)} /> : null}
                </View>
                {!note && entry.url ? <View style={st.meta}>
                  <Text style={kit.footnote}>Website</Text>
                  <Text numberOfLines={1} style={kit.body}>{entry.url}</Text>
                </View> : null}
                {entry.folder || entry.tags?.length ? <View style={st.badges}>
                  {entry.folder ? <Badge>{entry.folder}</Badge> : null}
                  {(entry.tags ?? []).map((tag) => <Badge key={tag}>{`#${tag}`}</Badge>)}
                </View> : null}
                <View style={st.actions}>
                  <Button compact variant="outlined" icon="pencil-outline" title="Edit" onPress={() => openEditor(entry.id)} />
                  <Button compact variant="dangerText" title="Delete" onPress={() => Alert.alert(note ? 'Delete secure note?' : 'Delete login?', entry.title, [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deleteEntry(entry.id) }])} />
                </View>
              </View> : null}
            </View>
          );
        })}
      </View>}
  </>;

  const labels = ([['folder', folders], ['tag', tags]] as const).flatMap(([kind, names]) => names.map((name) => ({ kind, name })));
  const settingsTab = <>
    <PageHeader title="Settings" right={headerActions} />
    <Message error={error} />
    <Message error={formError} />
    <Group header="Account">
      <ListItem icon="account-circle-outline" title="Account" supporting="Sign in, authenticator and devices" onPress={() => router.push('/account')} />
      <ListItem icon="cloud-sync-outline" title="Sync" supporting="Upload or restore your encrypted vault" onPress={() => router.push('/sync')} />
    </Group>
    <AutofillControls />
    <Group header="Folders and tags" footer="Add folders and tags when you edit an item. Rename or remove them here, then save.">
      {labels.length === 0 ? <ListItem title="No folders or tags yet" trailing="none" /> : null}
      {labels.map(({ kind, name }) => (
        <ListItem key={`${kind}:${name}`} icon={kind === 'folder' ? 'folder-outline' : 'pound'} title={name} supporting={kind === 'folder' ? 'Folder' : 'Tag'} trailing={<View style={st.rowActions}>
          <IconButton icon="pencil-outline" label={`Rename ${kind}: ${name}`} onPress={() => { setRenaming({ kind, name }); setLabelName(name); }} />
          <IconButton icon="trash-can-outline" label={`Remove ${kind}: ${name}`} onPress={() => editLabel(kind, name, null)} />
        </View>} />
      ))}
      {renaming ? <View key="rename" style={st.groupForm}>
        <FieldLabel>{`Rename ${renaming.kind} “${renaming.name}”`}</FieldLabel>
        <TextInput {...input} accessibilityLabel="New label name" value={labelName} onChangeText={setLabelName} maxLength={64} />
        <View style={st.actions}>
          <Button variant="filled" compact title="Rename" label="Apply label rename" onPress={() => editLabel(renaming.kind, renaming.name, labelName)} />
          <Button variant="text" compact title="Cancel" label="Cancel label rename" onPress={() => setRenaming(null)} />
        </View>
      </View> : null}
    </Group>
    <Group header="Security" footer={masterOpen ? 'Save your changes first. Older backups still open with the old password, and copies of the vault made before are not affected.' : undefined}>
      <ListItem icon="form-textbox-password" title="Change master password" state={{ expanded: masterOpen }} trailing={<Icon name={masterOpen ? 'chevron-up' : 'chevron-down'} small color={c.outline} />} onPress={() => { animateNext(); setMasterOpen(!masterOpen); }} />
      {masterOpen ? <View key="master" style={st.groupForm}>
        <PasswordInput label="Current master password" value={currentMaster} onChangeText={setCurrentMaster} />
        <PasswordInput label="New master password" value={newMaster} onChangeText={setNewMaster} />
        <PasswordInput label="Confirm new master password" value={newMasterConfirmation} onChangeText={setNewMasterConfirmation} />
        {newMaster ? <PasswordStrength password={newMaster} /> : null}
        <Button variant="filled" title="Update master password" onPress={() => {
          void changePassword(currentMaster, newMaster, newMasterConfirmation).finally(() => {
            setCurrentMaster('');
            setNewMaster('');
            setNewMasterConfirmation('');
          });
        }} />
      </View> : null}
    </Group>
    <Group header="Backup" footer="Backups are encrypted with your master password. The storage you pick may keep a copy online.">
      <ListItem icon="tray-arrow-up" title="Export encrypted backup" trailing="none" onPress={() => {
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
      {pendingRestore ? <View key="restore" style={st.groupForm}>
        <Banner tone="warning" text="A backup file is selected. Enter the password it was made with to restore it." />
        <PasswordInput label="Backup master password" value={restorePassword} onChangeText={setRestorePassword} />
        <Button variant="filled" title="Restore selected backup" onPress={() => {
          setBackupMessage(null);
          void previewBackup(restorePassword, pendingRestore).then((preview) => {
            if (!preview) return;
            Alert.alert('Replace vault?', `${preview.recordCount} records · ${new Date(preview.updatedUtc).toLocaleString()}. Current saved vault will be kept for recovery. Unsaved changes will be discarded. The backup password becomes your master password.`, [
              { text: 'Cancel' },
              { text: 'Restore', style: 'destructive', onPress: () => {
                void restoreBackup(restorePassword, pendingRestore);
              } },
            ]);
          }).finally(() => setRestorePassword(''));
        }} />
        <Button variant="text" title="Discard selected backup" onPress={() => setPendingRestore(null)} />
      </View> : <ListItem icon="tray-arrow-down" title="Restore from backup" trailing="none" onPress={() => {
        setBackupMessage(null);
        lock();
        void nativeBackupDocuments.read().then((candidate) => {
          if (candidate) setPendingRestore(candidate);
        }).catch(() => {
          setBackupMessage('Unable to read backup');
        });
      }} />}
    </Group>
    {backupMessage ? <Banner alert text={backupMessage} /> : null}
    <View style={st.trust}>
      <Icon name="lock-outline" small />
      <Text style={[kit.footnote, st.grow]}>Encrypted on this device with Argon2id and AES‑256‑GCM. Sync only ever sends encrypted data.</Text>
    </View>
  </>;

  return (
    <Screen
      scrollRef={scroll}
      keyboardBehavior="height"
      scrollProps={{ accessibilityLabel: 'Vault record list and editor' }}
      footer={keyboardVisible ? null : <NavigationBar items={navItems} value={tab} onChange={changeTab} />}
      overlay={<>
        {tab === 'vault' && !editorOpen && !keyboardVisible && copiedAt === null && total > 0 ? <Fab icon="plus" label="New item" onPress={() => openEditor()} /> : null}
        <Snackbar message={copiedAt === null ? null : 'Password copied'} detail={`Clipboard clears in ${clipboardSeconds}s`} action={<Button variant="text" compact title="Hide" label="Hide copy notice" style={st.snackAction} onPress={() => setCopiedAt(null)} />} />
      </>}>
      {tab === 'vault' ? (editorOpen ? editor : vaultTab) : null}
      {tab === 'security' ? <>
        <PageHeader title="Security" right={headerActions} />
        <Message error={error} />
        <SecurityDashboard snapshot={snapshot} busy={busy} onEdit={openEditor} />
      </> : null}
      {tab === 'settings' ? settingsTab : null}
    </Screen>
  );
}

function SaveState({ title }: { title: string }) {
  const { c, s } = usePalette();
  const st = useStyles();
  return (
    <View accessible accessibilityLabel="All changes saved" style={st.saveState}>
      <Icon name="check" small color={c.success} />
      <Text style={s.footnoteStrong}>{title}</Text>
    </View>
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
    <Group header="Autofill" footer={enabled ? 'Android suggests your saved logins above the keyboard.' : 'Set Personal Password as your autofill service to get login suggestions above the keyboard.'}>
      <ListItem icon="form-textbox" title="Password autofill" value={enabled ? 'On' : 'Off'} label={enabled ? 'Autofill settings' : 'Enable password autofill'} onPress={() => { void nativeAutofill.openSettings(); }} />
    </Group>
  );
}

function Loading() {
  const { dark, c, s } = usePalette();
  const st = useStyles();
  return (
    <SafeAreaView style={[s.safe, st.loading]}>
      <BrandMark large />
      <ActivityIndicator color={c.progress} accessibilityLabel="Loading vault" />
      <StatusBar style={dark ? 'light' : 'dark'} />
    </SafeAreaView>
  );
}

function CredentialShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const { s } = usePalette();
  const st = useStyles();
  return (
    <Screen centered>
      <View style={st.hero}>
        <BrandMark large />
        <View style={st.heroText}>
          <Text accessibilityRole="header" style={s.largeTitle}>{title}</Text>
          <Text style={s.secondary}>{subtitle}</Text>
        </View>
      </View>
      <View style={st.form}>{children}</View>
      <View style={st.shellFooter}>
        <Button variant="text" compact icon="account-circle-outline" title="Account and sync" style={st.start} onPress={() => router.push('/account')} />
        <View style={st.trust}>
          <Icon name="lock-outline" small />
          <Text style={[s.footnote, st.grow]}>Encrypted on this device with Argon2id and AES‑256‑GCM.</Text>
        </View>
      </View>
    </Screen>
  );
}

function InputRow({ children }: { children: ReactNode }) {
  const st = useStyles();
  return <View style={st.inputRow}>{children}</View>;
}

function PasswordInput({ label, value, onChangeText }: { label: string; value: string; onChangeText(value: string): void }) {
  const { c } = usePalette();
  const st = useStyles();
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View style={st.field}>
      <FieldLabel>{label}</FieldLabel>
      <View style={[st.inputRow, focused && st.inputFocused]}>
        <TextInput
          style={st.inputInner}
          placeholderTextColor={c.border}
          selectionColor={c.accent}
          accessibilityLabel={label}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={!visible}
          value={value}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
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

function Action({ busy, title, onPress }: { busy: boolean; title: string; onPress(): void }) {
  const { c } = usePalette();
  const st = useStyles();
  return busy ? <ActivityIndicator style={st.working} color={c.progress} accessibilityLabel="Working" /> : <Button variant="filled" title={title} onPress={onPress} />;
}

function Message({ error }: { error: string | null }) {
  const { c } = usePalette();
  return error ? <Banner alert tone="error" textColor={c.error} text={error} /> : null;
}

const useStyles = themed((c) => ({
  grow: { flexGrow: 1, flexShrink: 1 },
  start: { alignSelf: 'flex-start', marginLeft: -space.sm },
  loading: { alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.lg },
  hero: { gap: space.lg },
  heroText: { gap: space.sm },
  form: { gap: space.md },
  shellFooter: { gap: space.sm, paddingTop: space.sm },
  trust: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginRight: -space.sm },
  saveState: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: size.touch, paddingHorizontal: space.sm },
  field: { gap: space.sm },
  groupForm: { gap: space.md, padding: space.md },
  inputRow: { flexDirection: 'row', alignItems: 'center', minHeight: size.touch, borderRadius: radius.md, borderWidth: 1, borderColor: c.outline, backgroundColor: c.surface, paddingRight: space.xs },
  inputFocused: { borderColor: c.accent, borderWidth: 2, margin: -1 },
  inputInner: { ...type.body, flex: 1, minWidth: 0, color: c.text, minHeight: size.touch, paddingHorizontal: space.md, paddingVertical: space.sm },
  searchIcon: { paddingLeft: space.md, marginRight: -space.sm },
  chipStrip: { marginHorizontal: -space.md, marginVertical: -space.sm },
  chips: { gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touch + space.md, paddingHorizontal: space.md, paddingVertical: space.sm + space.xs },
  rowSeparator: { height: StyleSheet.hairlineWidth, backgroundColor: c.separator, marginLeft: space.md * 2 + size.tile },
  rowActions: { flexDirection: 'row', alignItems: 'center', marginRight: -space.sm },
  detail: { gap: space.md, paddingLeft: space.md * 2 + size.tile, paddingRight: space.md, paddingBottom: space.md },
  secret: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs, borderRadius: radius.md, backgroundColor: c.fill, paddingLeft: space.md, paddingRight: space.xs, paddingVertical: space.xs },
  meta: { gap: space.xs / 2 },
  secretText: { flexGrow: 1, flexShrink: 1, flexBasis: size.touch * 3 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  snackAction: { marginVertical: -space.xs },
  working: { minHeight: size.touch, minWidth: size.touch },
}));
