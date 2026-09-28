import React from 'react';
import renderer, { act } from 'react-test-renderer';
import DevicesScreen from '../../app/devices';
import { useAccount } from './account-context';
import { useVaultSession } from './session-context';
import { listDeviceSessions } from './account-devices';
import { SnapshotSessionRevokedError } from './snapshot-api';

jest.mock('./account-context', () => ({ useAccount: jest.fn() }));
jest.mock('./session-context', () => ({ useVaultSession: jest.fn() }));
jest.mock('./account-devices', () => ({ listDeviceSessions: jest.fn() }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));

let vault;
let account;
beforeEach(() => {
  jest.clearAllMocks();
  vault = { snapshot: { status: 'unlocked' }, lock: jest.fn() };
  account = { user: { id: 'owner' }, busy: false, signOut: jest.fn().mockResolvedValue(undefined) };
  useVaultSession.mockImplementation(() => vault);
  useAccount.mockImplementation(() => account);
});
const mount = async () => { let root; await act(async () => { root = renderer.create(<DevicesScreen />); }); return root; };
const load = (root) => root.root.findByProps({ accessibilityLabel: 'Load account devices' }).props.onPress();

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
