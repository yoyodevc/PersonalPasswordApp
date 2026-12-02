import React from 'react';
import { act, create } from 'react-test-renderer';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import VaultScreen from '../../app/index';
import { useVaultSession } from './session-context';
import { theme } from '../ui/theme';

jest.mock('./session-context', () => ({ useVaultSession: jest.fn() }));
jest.mock('./native-clipboard', () => ({ nativeClipboard: {} }));
jest.mock('./native-backup-documents', () => ({ nativeBackupDocuments: {} }));
jest.mock('./native-autofill', () => ({ nativeAutofill: {
  hasPendingAuthentication: jest.fn().mockReturnValue(false),
  clearEntries: jest.fn(), setEntries: jest.fn(),
  isEnabled: jest.fn().mockResolvedValue(false),
} }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

it.each(['light', 'dark'])('renders vault loading, first-run, locked, empty, error and recovery states in %s mode', async (scheme) => {
  const appearance = jest.spyOn(require('react-native'), 'useColorScheme').mockReturnValue(scheme);
  const palette = theme[scheme];
  const session = { snapshot: { status: 'starting' }, busy: false, error: null, pendingRestore: null };
  useVaultSession.mockImplementation(() => session);
  let root;
  await act(async () => { root = create(<VaultScreen />); });
  const refresh = async () => { await act(async () => { root.update(<VaultScreen />); }); };
  const background = () => StyleSheet.flatten(root.root.findByType(SafeAreaView).props.style).backgroundColor;
  try {
    expect(background()).toBe(palette.background);
    expect(root.root.findByProps({ accessibilityLabel: 'Loading vault' }).props.color).toBe(palette.progress);
    session.snapshot = { status: 'no-vault' };
    await refresh();
    expect(background()).toBe(palette.background);
    expect(root.root.findByProps({ children: 'Create your vault' })).toBeDefined();
    expect(root.root.findAllByProps({ accessibilityLabel: 'Loading vault' })).toHaveLength(0);
    expect(root.root.findByProps({ accessibilityLabel: 'Confirm password' }).props.secureTextEntry).toBe(true);

    session.snapshot = { status: 'locked' };
    session.error = 'Synthetic unlock failure';
    await refresh();
    expect(root.root.findByProps({ children: 'Vault locked' })).toBeDefined();
    const error = root.root.findByProps({ children: session.error });
    expect(error.props.accessibilityRole).toBe('alert');
    expect(StyleSheet.flatten(error.props.style).color).toBe(palette.error);
    session.busy = true;
    await refresh();
    expect(root.root.findByProps({ accessibilityLabel: 'Working' }).props.color).toBe(palette.progress);

    const now = '2026-10-02T00:00:00Z';
    session.snapshot = { status: 'unlocked', dirty: false, payload: { schemaVersion: 1, vaultId: 'synthetic', createdUtc: now, updatedUtc: now, settings: { idleLockMinutes: 5 }, entries: [] } };
    session.busy = false;
    session.error = null;
    await refresh();
    expect(background()).toBe(palette.background);
    const empty = root.root.findByProps({ children: 'Your vault is empty' });
    expect(StyleSheet.flatten(empty.props.style).color).toBe(palette.text);
    expect(root.root.findAllByProps({ children: 'Synthetic unlock failure' })).toHaveLength(0);
    expect(root.root.findAllByProps({ accessibilityLabel: 'Working' })).toHaveLength(0);
    expect(root.root.findAllByProps({ accessibilityLabel: 'Search records' })).toHaveLength(0);

    session.snapshot = { ...session.snapshot, dirty: true, payload: { ...session.snapshot.payload, entries: [{ id: 'fixture', kind: 'login', title: 'Synthetic saved login', username: 'Fixture', password: 'violet comet orchard pencil harbor', url: '', notes: '', favorite: false, createdUtc: now, updatedUtc: now }] } };
    session.error = 'Synthetic save failure';
    await refresh();
    expect(root.root.findByProps({ children: 'Synthetic saved login' })).toBeDefined();
    const search = root.root.findByProps({ accessibilityLabel: 'Search records' });
    expect(search.props.placeholderTextColor).toBe(palette.border);
    expect(root.root.findAllByProps({ children: 'Your vault is empty' })).toHaveLength(0);
    expect(root.root.findByProps({ children: 'Synthetic save failure' }).props.accessibilityRole).toBe('alert');
    expect(root.root.findByProps({ title: 'Save changes' })).toBeDefined();
    session.snapshot = { ...session.snapshot, dirty: false };
    session.error = null;
    await refresh();
    expect(root.root.findByProps({ title: 'Saved' })).toBeDefined();
    expect(root.root.findAllByProps({ children: 'Synthetic save failure' })).toHaveLength(0);
  } finally {
    await act(async () => { root.unmount(); });
    appearance.mockRestore();
  }
});
