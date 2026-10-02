import React from 'react';
import { act, create } from 'react-test-renderer';
import { Alert, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../ui/theme';
import MfaScreen from '../../app/mfa';
import { useAccount } from './account-context';
import { useVaultSession } from './session-context';
import { confirmTotpReplacement, enrollTotp, readTotpState, removeTotp, replaceTotp, verifyTotp } from './account-mfa';

jest.mock('./account-context', () => ({ useAccount: jest.fn() }));
jest.mock('./session-context', () => ({ useVaultSession: jest.fn() }));
jest.mock('./account-mfa', () => ({ enrollTotp: jest.fn(), readTotpState: jest.fn(), verifyTotp: jest.fn(), removeTotp: jest.fn(), replaceTotp: jest.fn(), confirmTotpReplacement: jest.fn() }));
jest.mock('expo-router', () => ({ router: { replace: jest.fn() } }));

beforeEach(() => {
  jest.clearAllMocks();
  useAccount.mockReturnValue({ user: { id: 'owner', email: 'synthetic@example.invalid' } });
  useVaultSession.mockReturnValue({ snapshot: { status: 'unlocked' }, lock: jest.fn() });
  readTotpState.mockResolvedValue({ factorId: null, verified: false });
  enrollTotp.mockResolvedValue({ id: 'factor', secret: 'SyntheticSetupKey20', expiresAt: Date.now() + 300000 });
  verifyTotp.mockResolvedValue(undefined);
  removeTotp.mockResolvedValue(undefined);
  replaceTotp.mockResolvedValue({ id: 'new', secret: 'SyntheticReplacement21', expiresAt: Date.now() + 300000, replaces: 'old' });
  confirmTotpReplacement.mockResolvedValue(undefined);
});
async function mount() {
  let root;
  await act(async () => { root = create(<MfaScreen />); });
  return root;
}
async function input(root, label, value) {
  await act(async () => root.root.findByProps({ accessibilityLabel: label }).props.onChangeText(value));
}
async function press(root, title) {
  await act(async () => root.root.findByProps({ title }).props.onPress());
}
async function setup(root) {
  await input(root, 'Account password for MFA setup', 'SyntheticAccountPassword20!');
  await press(root, 'Set up authenticator');
}

it.each(['light', 'dark'])('renders MFA loading, empty, error and recovery states in %s mode', async (scheme) => {
  const appearance = jest.spyOn(require('react-native'), 'useColorScheme').mockReturnValue(scheme);
  const palette = theme[scheme];
  let resolve;
  readTotpState.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
  const root = await mount();
  try {
    expect(StyleSheet.flatten(root.root.findByType(SafeAreaView).props.style).backgroundColor).toBe(palette.background);
    expect(root.root.findByProps({ accessibilityLabel: 'Updating account MFA' }).props.color).toBe(palette.progress);
    await act(async () => { resolve({ factorId: null, verified: false, factors: [] }); });
    const empty = root.root.findByProps({ children: 'Confirm your account password to start setup. This replaces any incomplete, unverified setup.' });
    expect(StyleSheet.flatten(empty.props.style).color).toBe(palette.text);
    expect(root.root.findAllByProps({ accessibilityLabel: 'Updating account MFA' })).toHaveLength(0);

    enrollTotp.mockRejectedValueOnce(new Error('Synthetic offline failure'));
    await setup(root);
    const errorText = 'Unable to complete MFA. Check your account password or current code and retry when connected. Server verification limits apply.';
    const error = root.root.findByProps({ children: errorText });
    expect(error.props.accessibilityRole).toBe('alert');
    expect(StyleSheet.flatten(error.props.style).color).toBe(palette.text);

    await setup(root);
    expect(root.root.findAllByProps({ children: errorText })).toHaveLength(0);
    const key = root.root.findByProps({ children: 'SyntheticSetupKey20' });
    expect(StyleSheet.flatten(key.props.style).color).toBe(palette.text);
    const code = root.root.findByProps({ accessibilityLabel: 'Authenticator code' });
    expect(code.props.placeholderTextColor).toBe(palette.border);
    expect(StyleSheet.flatten(code.props.style).color).toBe(palette.text);
    await input(root, 'Authenticator code', '123456');
    await press(root, 'Verify authenticator code');
    const verified = root.root.findByProps({ children: 'MFA is verified for this account session.' });
    expect(StyleSheet.flatten(verified.props.style).color).toBe(palette.text);
    expect(root.root.findAllByProps({ children: 'SyntheticSetupKey20' })).toHaveLength(0);
    expect(useVaultSession().lock).not.toHaveBeenCalled();
  } finally {
    await act(async () => { root.unmount(); });
    appearance.mockRestore();
  }
});

it('authenticator removal requires explicit confirmation, then signs out without unlocking the vault', async () => {
  const signOut = jest.fn().mockResolvedValue(undefined);
  useAccount.mockReturnValue({ user: { id: 'owner', email: 'synthetic@example.invalid' }, signOut });
  readTotpState.mockResolvedValue({ factorId: 'old', verified: true, factors: [{ id: 'old', name: 'Original authenticator' }] });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const root = await mount();
  try {
    await input(root, 'Account password for authenticator changes', 'SyntheticAccountPassword21!');
    await input(root, 'Current authenticator code for changes', '123456');
    await press(root, 'Remove authenticator');
    expect(removeTotp).not.toHaveBeenCalled();
    expect(JSON.stringify(root.toJSON())).not.toContain('SyntheticAccountPassword21!');
    await act(async () => alert.mock.calls.at(-1)[2].find((item) => item.text === 'Remove authenticator').onPress());
    expect(removeTotp).toHaveBeenCalledWith('owner', 'synthetic@example.invalid', 'SyntheticAccountPassword21!', '123456', 'old', expect.any(Function), expect.any(Function));
    expect(signOut).toHaveBeenCalled();
    expect(JSON.stringify(root.toJSON())).toContain('cannot recover your vault master password');
  } finally { await act(async () => root.unmount()); alert.mockRestore(); }
});

it('replacement uses a new setup and confirms the new code before removing the old factor', async () => {
  readTotpState.mockResolvedValue({ factorId: 'old', verified: true, factors: [{ id: 'old', name: 'Original authenticator' }] });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const root = await mount();
  try {
    await input(root, 'Account password for authenticator changes', 'SyntheticAccountPassword21!');
    await input(root, 'Current authenticator code for changes', '123456');
    await press(root, 'Replace authenticator');
    await act(async () => alert.mock.calls.at(-1)[2].find((item) => item.text === 'Start replacement').onPress());
    expect(JSON.stringify(root.toJSON())).toContain('SyntheticReplacement21');
    expect(confirmTotpReplacement).not.toHaveBeenCalled();
    await input(root, 'Authenticator code', '654321');
    await press(root, 'Verify authenticator code');
    expect(confirmTotpReplacement).toHaveBeenCalledWith('owner', expect.objectContaining({ id: 'new', replaces: 'old' }), '654321', expect.any(Function));
    expect(JSON.stringify(root.toJSON())).not.toContain('SyntheticReplacement21');
    expect(removeTotp).not.toHaveBeenCalled();
  } finally { await act(async () => root.unmount()); alert.mockRestore(); }
});

it('clears password and code, activates only after verification, and discards the setup secret', async () => {
  const root = await mount();
  expect(root.root.findByProps({ accessibilityLabel: 'Account password for MFA setup' }).props.secureTextEntry).toBe(true);
  await setup(root);
  expect(enrollTotp).toHaveBeenCalledWith('owner', 'synthetic@example.invalid', 'SyntheticAccountPassword20!', expect.any(Function));
  expect(JSON.stringify(root.toJSON())).not.toContain('SyntheticAccountPassword20!');
  expect(JSON.stringify(root.toJSON())).toContain('SyntheticSetupKey20');
  verifyTotp.mockRejectedValueOnce(new Error('Private server details'));
  await input(root, 'Authenticator code', '123456');
  await press(root, 'Verify authenticator code');
  expect(root.root.findByProps({ accessibilityLabel: 'Authenticator code' }).props.value).toBe('');
  expect(JSON.stringify(root.toJSON())).not.toContain('Private server details');
  expect(root.root.findAllByProps({ title: 'Open encrypted sync' })).toHaveLength(0);
  await input(root, 'Authenticator code', '654321');
  await press(root, 'Verify authenticator code');
  expect(JSON.stringify(root.toJSON())).not.toContain('SyntheticSetupKey20');
  expect(JSON.stringify(root.toJSON())).toContain('MFA is verified');
  await act(async () => root.unmount());
});

it('requires fresh setup after its five-minute confirmation window expires', async () => {
  enrollTotp.mockResolvedValue({ id: 'factor', secret: 'SyntheticSetupKey20', expiresAt: Date.now() - 1 });
  const root = await mount();
  await setup(root);
  await input(root, 'Authenticator code', '123456');
  await press(root, 'Verify authenticator code');
  expect(verifyTotp).not.toHaveBeenCalled();
  expect(JSON.stringify(root.toJSON())).toContain('Setup expired');
  expect(JSON.stringify(root.toJSON())).not.toContain('SyntheticSetupKey20');
  await act(async () => root.unmount());
});

it('does not display a delayed enrollment secret after the vault locks', async () => {
  let finish;
  enrollTotp.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  const root = await mount();
  await setup(root);
  useVaultSession.mockReturnValue({ snapshot: { status: 'locked' } });
  await act(async () => root.update(<MfaScreen />));
  await act(async () => finish({ id: 'factor', secret: 'SyntheticSetupKey20', expiresAt: Date.now() + 300000 }));
  expect(JSON.stringify(root.toJSON())).not.toContain('SyntheticSetupKey20');
  expect(verifyTotp).not.toHaveBeenCalled();
  await act(async () => root.unmount());
});
