import React from 'react';
import renderer, { act } from 'react-test-renderer';
import DevicesScreen from '../../app/devices';
import { Alert, StyleSheet } from 'react-native';
import { useAccount } from './account-context';
import { useVaultSession } from './session-context';
import { listDeviceSessions, revokeDeviceSessions } from './account-devices';
import { readTotpState } from './account-mfa';
import { SnapshotSessionRevokedError } from './snapshot-api';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../ui/theme';

jest.mock('./account-context', () => ({ useAccount: jest.fn() }));
jest.mock('./session-context', () => ({ useVaultSession: jest.fn() }));
jest.mock('./account-devices', () => ({ listDeviceSessions: jest.fn(), revokeDeviceSessions: jest.fn() }));
jest.mock('./account-mfa', () => ({ readTotpState: jest.fn() }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));

let vault;
let account;
beforeEach(() => {
  jest.clearAllMocks();
  vault = { snapshot: { status: 'unlocked' }, lock: jest.fn() };
  account = { user: { id: 'owner', email: 'fixture@example.invalid' }, busy: false, signOut: jest.fn().mockResolvedValue(undefined) };
  useVaultSession.mockImplementation(() => vault);
  useAccount.mockImplementation(() => account);
  readTotpState.mockResolvedValue({ factorId: 'factor', factors: [{ id: 'factor', name: 'Authenticator' }] });
});
const mount = async () => { let root; await act(async () => { root = renderer.create(<DevicesScreen />); }); return root; };
const load = (root) => root.root.findByProps({ accessibilityLabel: 'Load account devices' }).props.onPress();

it.each(['light', 'dark'])('renders device loading, empty, error and recovery states in %s mode', async (scheme) => {
  const appearance = jest.spyOn(require('react-native'), 'useColorScheme').mockReturnValue(scheme);
  const palette = theme[scheme];
  let resolve;
  listDeviceSessions.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
  const root = await mount();
  try {
    expect(StyleSheet.flatten(root.root.findByType(SafeAreaView).props.style).backgroundColor).toBe(palette.background);
    await act(async () => { load(root); });
    expect(root.root.findByProps({ accessibilityLabel: 'Loading devices' }).props.color).toBe(palette.progress);
    await act(async () => { resolve([]); });
    const empty = root.root.findByProps({ children: 'No active account sessions found.' });
    expect(StyleSheet.flatten(empty.props.style).color).toBe(palette.text);
    expect(root.root.findAllByProps({ accessibilityLabel: 'Loading devices' })).toHaveLength(0);

    listDeviceSessions.mockRejectedValueOnce(new Error('Synthetic offline failure'));
    await act(async () => { await load(root); });
    const error = root.root.findByProps({ children: 'Unable to load account devices. Retry when connected.' });
    expect(error.props.accessibilityRole).toBe('alert');
    expect(StyleSheet.flatten(error.props.style).color).toBe(palette.text);

    listDeviceSessions.mockResolvedValueOnce([{ id: 'synthetic-session', label: 'Synthetic phone', current: false, lastActivity: null }]);
    await act(async () => { await load(root); });
    expect(root.root.findAllByProps({ children: 'Unable to load account devices. Retry when connected.' })).toHaveLength(0);
    const device = root.root.findAll((node) => Array.isArray(node.props.children) && node.props.children[0] === 'Synthetic phone')[0];
    expect(device).toBeDefined();
    expect(StyleSheet.flatten(device.props.style).color).toBe(palette.text);
  } finally {
    await act(async () => { root.unmount(); });
    appearance.mockRestore();
  }
});

it('discards a device response when the signed-in account changes', async () => {
  let resolve;
  listDeviceSessions.mockImplementation(() => new Promise((done) => { resolve = done; }));
  const root = await mount();
  await act(async () => { load(root); });
  account = { ...account, user: { id: 'other-owner' } };
  await act(async () => { root.update(<DevicesScreen />); });
  await act(async () => { resolve([{ id: 'fixture', label: 'Private old device', lastActivity: null, current: true }]); });
  expect(JSON.stringify(root.toJSON())).not.toContain('Private old device');
  await act(async () => { root.unmount(); });
});

it('locks and clears local account credentials when device listing detects revocation', async () => {
  listDeviceSessions.mockRejectedValue(new SnapshotSessionRevokedError());
  const root = await mount();
  await act(async () => { load(root); });
  expect(vault.lock).toHaveBeenCalledTimes(1);
  expect(account.signOut).toHaveBeenCalledTimes(1);
  await act(async () => { root.unmount(); });
});

it('requires explicit confirmation and clears password/code before signing out a selected session', async () => {
  const target = { id: 'fixture-session', label: 'Windows', lastActivity: null, current: false };
  listDeviceSessions.mockResolvedValue([target]);
  revokeDeviceSessions.mockResolvedValue({ count: 1, current: false });
  const dialog = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const root = await mount();
  await act(async () => { load(root); });
  await act(async () => {
    root.root.findByProps({ accessibilityLabel: 'Device action account password' }).props.onChangeText('synthetic-password');
    root.root.findByProps({ accessibilityLabel: 'Device action authenticator code' }).props.onChangeText('123456');
  });
  const action = () => root.root.findByProps({ testID: 'revoke-session-fixture-session' });
  expect(action().props.focusable).toBe(true);
  await act(async () => { action().props.onFocus(); });
  expect(StyleSheet.flatten(action().props.style).borderColor).toBe('#FFFFFF');
  await act(async () => { action().props.onBlur(); });
  expect(StyleSheet.flatten(action().props.style).borderColor).toBe('transparent');
  await act(async () => { root.root.findByProps({ testID: 'revoke-session-fixture-session' }).props.onPress(); });
  expect(revokeDeviceSessions).not.toHaveBeenCalled();
  expect(action().props.focusable).toBe(false);
  expect(root.root.findByProps({ accessibilityLabel: 'Device action account password' }).props.value).toBe('');
  expect(root.root.findByProps({ accessibilityLabel: 'Device action authenticator code' }).props.value).toBe('');
  await act(async () => { dialog.mock.calls.at(-1)[2].find((button) => button.text === 'Sign out').onPress(); });
  expect(revokeDeviceSessions).toHaveBeenCalledWith('owner', 'fixture@example.invalid', 'synthetic-password', '123456', 'factor', target, expect.anything(), expect.any(Function), expect.any(Function));
  await act(async () => { root.unmount(); });
  dialog.mockRestore();
});

it('ignores a revocation confirmation after an account change', async () => {
  listDeviceSessions.mockResolvedValue([{ id: 'fixture-session', label: 'Windows', lastActivity: null, current: false }]);
  const dialog = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const root = await mount();
  await act(async () => { load(root); });
  await act(async () => {
    root.root.findByProps({ accessibilityLabel: 'Device action account password' }).props.onChangeText('synthetic-password');
    root.root.findByProps({ accessibilityLabel: 'Device action authenticator code' }).props.onChangeText('123456');
  });
  await act(async () => { root.root.findByProps({ accessibilityLabel: 'Sign out other account sessions' }).props.onPress(); });
  const confirm = dialog.mock.calls.at(-1)[2].find((button) => button.text === 'Sign out').onPress;
  account = { ...account, user: { id: 'other-owner' } };
  await act(async () => { root.update(<DevicesScreen />); });
  await act(async () => { confirm(); });
  expect(revokeDeviceSessions).not.toHaveBeenCalled();
  await act(async () => { root.unmount(); });
  dialog.mockRestore();
});

it('clears the account screen state when current-device revocation is confirmed', async () => {
  listDeviceSessions.mockResolvedValue([{ id: 'fixture-session', label: 'Android', lastActivity: null, current: true }]);
  revokeDeviceSessions.mockImplementation(async (...args) => { args[8](); return { count: 2, current: true }; });
  const dialog = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const root = await mount();
  await act(async () => { load(root); });
  await act(async () => {
    root.root.findByProps({ accessibilityLabel: 'Device action account password' }).props.onChangeText('synthetic-password');
    root.root.findByProps({ accessibilityLabel: 'Device action authenticator code' }).props.onChangeText('123456');
  });
  await act(async () => { root.root.findByProps({ testID: 'revoke-session-fixture-session' }).props.onPress(); });
  await act(async () => { dialog.mock.calls.at(-1)[2].find((button) => button.text === 'Sign out').onPress(); });
  expect(vault.lock).toHaveBeenCalledTimes(1);
  expect(account.signOut).toHaveBeenCalledTimes(1);
  await act(async () => { root.unmount(); });
  dialog.mockRestore();
});
