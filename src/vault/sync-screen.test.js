import React from 'react';
import { act, create } from 'react-test-renderer';
import { Alert, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../ui/theme';
import SyncScreen from '../../app/sync';
import { useAccount } from './account-context';
import { useVaultSession } from './session-context';
import { readRemoteSnapshot, writeRemoteSnapshot, SnapshotConflictError, SnapshotMfaError, SnapshotSessionRevokedError } from './snapshot-api';

jest.mock('./account-context', () => ({ useAccount: jest.fn() }));
jest.mock('./session-context', () => ({ useVaultSession: jest.fn() }));
jest.mock('./snapshot-api', () => ({
  readRemoteSnapshot: jest.fn(), writeRemoteSnapshot: jest.fn(), SnapshotConflictError: class extends Error {}, SnapshotMfaError: class extends Error {}, SnapshotSessionRevokedError: class extends Error {},
}));
jest.mock('expo-router', () => ({ router: { replace: jest.fn(), push: jest.fn() } }));

const local = new Uint8Array([19, 1]);
const remote = { envelope: new Uint8Array([19, 2]), revision: 2, vaultId: 'synthetic', updatedUtc: '2026-09-28T00:00:00Z' };
let vault;
let alert;

beforeEach(() => {
  jest.clearAllMocks();
  useAccount.mockReturnValue({ user: { id: 'synthetic-owner' }, busy: false, signOut: jest.fn().mockResolvedValue(undefined) });
  vault = {
    snapshot: { status: 'unlocked', dirty: false, payload: { entries: [{ title: 'Synthetic local record' }], updatedUtc: remote.updatedUtc } },
    busy: false, error: null, exportBackup: jest.fn().mockResolvedValue(local),
    previewBackup: jest.fn().mockResolvedValue({ recordCount: 2, updatedUtc: remote.updatedUtc }),
    restoreSyncedSnapshot: jest.fn().mockResolvedValue(true),
    lock: jest.fn(),
  };
  useVaultSession.mockImplementation(() => vault);
  readRemoteSnapshot.mockResolvedValue(null);
  writeRemoteSnapshot.mockResolvedValue(1);
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

afterEach(() => alert.mockRestore());

async function mount() {
  let root;
  await act(async () => { root = create(<SyncScreen />); });
  return root;
}
async function press(root, title) {
  await act(async () => { root.root.findByProps({ title }).props.onPress(); });
}
async function enter(root, password) {
  await act(async () => { root.root.findByProps({ accessibilityLabel: 'Remote vault master password' }).props.onChangeText(password); });
}
async function confirm() {
  await act(async () => { alert.mock.calls.at(-1)[2].find((button) => button.text === 'Use selected version').onPress(); });
}
async function inspect(root) {
  await press(root, 'Check sync');
  await enter(root, 'SyntheticRemoteMaster19!');
  await press(root, 'Inspect remote vault locally');
}

it.each(['light', 'dark'])('renders sync loading, empty, error and recovery states in %s mode', async (scheme) => {
  const appearance = jest.spyOn(require('react-native'), 'useColorScheme').mockReturnValue(scheme);
  const palette = theme[scheme];
  let resolve;
  readRemoteSnapshot.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
  const root = await mount();
  try {
    expect(StyleSheet.flatten(root.root.findByType(SafeAreaView).props.style).backgroundColor).toBe(palette.background);
    await press(root, 'Check sync');
    expect(root.root.findByProps({ accessibilityLabel: 'Sync in progress' }).props.color).toBe(palette.progress);
    await act(async () => { resolve(null); });
    const empty = root.root.findByProps({ children: 'No remote snapshot exists. You can upload your saved encrypted vault.' });
    expect(StyleSheet.flatten(empty.props.style).color).toBe(palette.text);
    expect(root.root.findAllByProps({ accessibilityLabel: 'Sync in progress' })).toHaveLength(0);

    readRemoteSnapshot.mockRejectedValueOnce(new Error('Synthetic offline failure'));
    await press(root, 'Check sync');
    const error = root.root.findByProps({ children: 'Sync could not be completed. Your local saved vault is preserved. Check sync before retrying an upload.' });
    expect(error.props.accessibilityRole).toBe('alert');
    expect(StyleSheet.flatten(error.props.style).color).toBe(palette.text);

    readRemoteSnapshot.mockResolvedValueOnce({ ...remote, envelope: local });
    await press(root, 'Check sync');
    const recovered = root.root.findByProps({ children: 'Your saved vault matches the remote encrypted snapshot.' });
    expect(StyleSheet.flatten(recovered.props.style).color).toBe(palette.text);
    expect(root.root.findAllByProps({ children: 'Sync could not be completed. Your local saved vault is preserved. Check sync before retrying an upload.' })).toHaveLength(0);
    expect(vault.restoreSyncedSnapshot).not.toHaveBeenCalled();
    expect(writeRemoteSnapshot).not.toHaveBeenCalled();
  } finally {
    await act(async () => { root.unmount(); });
    appearance.mockRestore();
  }
});

it('shows how to complete account MFA when sync is denied', async () => {
  readRemoteSnapshot.mockRejectedValue(new SnapshotMfaError());
  const root = await mount();
  await press(root, 'Check sync');
  expect(JSON.stringify(root.toJSON())).toContain('Complete account MFA before syncing');
  expect(root.root.findByProps({ title: 'Account authenticator' })).toBeDefined();
  expect(writeRemoteSnapshot).not.toHaveBeenCalled();
  await act(async () => root.unmount());
});

it('locks the vault and signs out when the server reports session revocation', async () => {
  readRemoteSnapshot.mockRejectedValue(new SnapshotSessionRevokedError());
  const root = await mount();
  await press(root, 'Check sync');
  expect(vault.lock).toHaveBeenCalled();
  expect(useAccount().signOut).toHaveBeenCalled();
  expect(vault.restoreSyncedSnapshot).not.toHaveBeenCalled();
  expect(writeRemoteSnapshot).not.toHaveBeenCalled();
  await act(async () => root.unmount());
});

it('requires inspection and explicit choice before remote replacement; master password stays local', async () => {
  readRemoteSnapshot.mockResolvedValue(remote);
  const root = await mount();
  await press(root, 'Check sync');
  expect(root.root.findByProps({ title: 'Use this device’s saved vault' }).props.disabled).toBe(true);
  expect(vault.restoreSyncedSnapshot).not.toHaveBeenCalled();
  await enter(root, 'SyntheticRemoteMaster19!');
  await press(root, 'Inspect remote vault locally');
  expect(vault.previewBackup).toHaveBeenCalledWith('SyntheticRemoteMaster19!', remote.envelope);
  expect(root.root.findByProps({ accessibilityLabel: 'Remote vault master password' }).props.value).toBe('');
  await enter(root, 'SyntheticRemoteMaster19!');
  await press(root, 'Use inspected remote vault');
  expect(vault.restoreSyncedSnapshot).not.toHaveBeenCalled();
  await confirm();
  expect(vault.restoreSyncedSnapshot).toHaveBeenCalledWith('SyntheticRemoteMaster19!', remote.envelope, local, expect.any(AbortSignal));
  expect(writeRemoteSnapshot).not.toHaveBeenCalled();
  expect(JSON.stringify(root.toJSON())).not.toContain('SyntheticRemoteMaster19!');
  await act(async () => root.unmount());
});

it('keeps offline failure visible and retries without changing local bytes', async () => {
  readRemoteSnapshot.mockRejectedValueOnce(new Error('offline'));
  const root = await mount();
  await press(root, 'Check sync');
  expect(JSON.stringify(root.toJSON())).toContain('Your local saved vault is preserved');
  expect(vault.restoreSyncedSnapshot).not.toHaveBeenCalled();
  await press(root, 'Check sync');
  await press(root, 'Use this device’s saved vault');
  await confirm();
  expect(writeRemoteSnapshot).toHaveBeenCalledWith(0, local, expect.any(AbortSignal));
  expect(JSON.stringify(root.toJSON())).toContain('Encrypted vault uploaded');
  await act(async () => root.unmount());
});

it('preserves versions on concurrent upload and requires fresh inspection', async () => {
  readRemoteSnapshot.mockResolvedValue(remote);
  writeRemoteSnapshot.mockRejectedValue(new SnapshotConflictError());
  const root = await mount();
  await inspect(root);
  await press(root, 'Use this device’s saved vault');
  await confirm();
  expect(writeRemoteSnapshot).toHaveBeenCalledWith(2, local, expect.any(AbortSignal));
  expect(JSON.stringify(root.toJSON())).toContain('Both saved versions remain intact');
  expect(vault.restoreSyncedSnapshot).not.toHaveBeenCalled();
  expect(root.root.findAllByProps({ title: 'Use this device’s saved vault' })).toHaveLength(0);
  await act(async () => root.unmount());
});

it('rejects remote changes after inspection and failed authentication without replacing local', async () => {
  readRemoteSnapshot.mockResolvedValue(remote);
  const root = await mount();
  vault.previewBackup.mockResolvedValueOnce(undefined);
  await inspect(root);
  expect(root.root.findByProps({ title: 'Use inspected remote vault' }).props.disabled).toBe(true);
  await enter(root, 'SyntheticRemoteMaster19!');
  await press(root, 'Inspect remote vault locally');
  await enter(root, 'SyntheticRemoteMaster19!');
  await press(root, 'Use inspected remote vault');
  readRemoteSnapshot.mockResolvedValue({ ...remote, revision: 3 });
  await confirm();
  expect(vault.restoreSyncedSnapshot).not.toHaveBeenCalled();
  expect(JSON.stringify(root.toJSON())).toContain('Both saved versions remain intact');
  await act(async () => root.unmount());
});

it('ignores an in-flight download and stale consent after locking', async () => {
  readRemoteSnapshot.mockResolvedValue(remote);
  const root = await mount();
  await inspect(root);
  await press(root, 'Use this device’s saved vault');
  let finish;
  readRemoteSnapshot.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  await press(root, 'Check sync');
  vault = { ...vault, snapshot: { status: 'locked' } };
  await act(async () => { root.update(<SyncScreen />); });
  await act(async () => finish(remote));
  await confirm();
  expect(writeRemoteSnapshot).not.toHaveBeenCalled();
  expect(vault.restoreSyncedSnapshot).not.toHaveBeenCalled();
  expect(JSON.stringify(root.toJSON())).toContain('Unlock your local vault');
  await act(async () => root.unmount());
});
