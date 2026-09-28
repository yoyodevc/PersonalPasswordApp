import React from 'react';
import { act, create } from 'react-test-renderer';
import { Alert } from 'react-native';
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
