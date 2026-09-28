import React from 'react';
import { act, create } from 'react-test-renderer';
import { AccountProvider, useAccount } from './account-context';
import { accountClient, clearAccountCredentials } from './account-client';
import { useVaultSession } from './session-context';

jest.mock('./account-client', () => ({
  withAccountOperation: (operation) => operation(),
  accountClient: { auth: { getSession: jest.fn(), getUser: jest.fn(), signInWithPassword: jest.fn(), signUp: jest.fn(), signOut: jest.fn(), onAuthStateChange: jest.fn(), startAutoRefresh: jest.fn(), stopAutoRefresh: jest.fn() } },
  clearAccountCredentials: jest.fn(),
}));
jest.mock('./session-context', () => ({ useVaultSession: jest.fn() }));
const user = { id: 'account-id', email: 'person@example.com' };
const session = { user, access_token: 'PrivateAccessToken', refresh_token: 'PrivateRefreshToken' };
let latest;
let authListener;
let unsubscribe;
let lock;
let unlock;
function Probe() { latest = useAccount(); return null; }
async function mount() {
  let root;
  await act(async () => { root = create(<AccountProvider><Probe /></AccountProvider>); });
  return root;
}
beforeEach(() => {
  jest.clearAllMocks();
  lock = jest.fn();
  unlock = jest.fn();
  useVaultSession.mockReturnValue({ lock, unlock });
  unsubscribe = jest.fn();
  accountClient.auth.onAuthStateChange.mockImplementation((listener) => { authListener = listener; return { data: { subscription: { unsubscribe } } }; });
  accountClient.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  accountClient.auth.getUser.mockResolvedValue({ data: { user }, error: null });
  accountClient.auth.signInWithPassword.mockResolvedValue({ data: { session, user }, error: null });
  accountClient.auth.signUp.mockResolvedValue({ data: { session: null, user }, error: null });
  accountClient.auth.signOut.mockResolvedValue({ error: null });
  clearAccountCredentials.mockResolvedValue(undefined);
});

it('sends only account credentials, never unlocks the vault, and locks before signing out', async () => {
  const root = await mount();
  await act(async () => { await latest.signIn(' person@example.com ', '  AccountPasswordOnly  '); });
  expect(accountClient.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'person@example.com', password: '  AccountPasswordOnly  ' });
  expect(latest.status).toBe('signed-in');
  expect(latest.user).toEqual(user);
  expect(JSON.stringify(latest)).not.toContain('PrivateAccessToken');
  expect(JSON.stringify(latest)).not.toContain('PrivateRefreshToken');
  expect(unlock).not.toHaveBeenCalled();
  accountClient.auth.signOut.mockImplementation(async () => { expect(lock).toHaveBeenCalled(); return { error: new Error('offline') }; });
  await act(async () => { await latest.signOut(); });
  expect(clearAccountCredentials).toHaveBeenCalled();
  expect(latest.status).toBe('signed-out');
  expect(latest.user).toBeNull();
  expect(latest.busy).toBe(false);
  expect(latest.message).toContain('Server revocation could not be confirmed');
  await act(async () => { root.unmount(); });
});

it('restores and validates a saved account after process restart without unlocking', async () => {
  accountClient.auth.getSession.mockResolvedValue({ data: { session }, error: null });
  let root = await mount();
  expect(latest.status).toBe('signed-in');
  expect(accountClient.auth.getUser).toHaveBeenCalledTimes(1);
  await act(async () => { root.unmount(); });
  expect(unsubscribe).toHaveBeenCalled();
  expect(accountClient.auth.stopAutoRefresh).toHaveBeenCalled();
  root = await mount();
  expect(latest.status).toBe('signed-in');
  expect(accountClient.auth.getUser).toHaveBeenCalledTimes(2);
  expect(unlock).not.toHaveBeenCalled();
  await act(async () => { root.unmount(); });
});

it('rejects expired sessions, clears their credentials and keeps the vault locked', async () => {
  accountClient.auth.getSession.mockResolvedValue({ data: { session }, error: null });
  accountClient.auth.getUser.mockResolvedValue({ data: { user: null }, error: { status: 401 } });
  const root = await mount();
  expect(latest.status).toBe('signed-out');
  expect(latest.user).toBeNull();
  expect(clearAccountCredentials).toHaveBeenCalled();
  expect(lock).toHaveBeenCalled();
  await act(async () => { authListener('SIGNED_OUT', null); });
  expect(latest.status).toBe('signed-out');
  expect(unlock).not.toHaveBeenCalled();
  await act(async () => { root.unmount(); });
});

it('handles account confirmation and generic errors without changing vault keys', async () => {
  const root = await mount();
  await act(async () => { await latest.signUp(user.email, 'AccountPasswordOnly'); });
  expect(latest.status).toBe('signed-out');
  expect(latest.message).toContain('Check your email');
  accountClient.auth.signInWithPassword.mockResolvedValue({ data: {}, error: { message: 'SensitiveServerDetail' } });
  await act(async () => { await latest.signIn(user.email, 'AccountPasswordOnly'); });
  expect(latest.error).not.toContain('SensitiveServerDetail');
  expect(latest.busy).toBe(false);
  expect(unlock).not.toHaveBeenCalled();
  await act(async () => { root.unmount(); });
});
