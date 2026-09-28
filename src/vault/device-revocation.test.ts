import { accountClient, clearAccountCredentials } from './account-client';
import { recentMfa } from './account-mfa';
import { revokeDeviceSessions } from './account-devices';

jest.mock('./account-client', () => ({
  accountClient: { rpc: jest.fn(), auth: { signOut: jest.fn() } },
  clearAccountCredentials: jest.fn(), withAccountOperation: (operation: () => Promise<unknown>) => operation(),
}));
jest.mock('./account-mfa', () => ({ recentMfa: jest.fn() }));

const target = { id: '22050000-0000-4000-8000-000000000012', label: 'Android', lastActivity: null, current: false };
const signal = () => new AbortController().signal;
const run = (selected = target, ensure = () => {}, lock = () => {}) => revokeDeviceSessions('owner', 'fixture@example.invalid', 'synthetic-password', '123456', 'factor', selected, signal(), ensure, lock);

beforeEach(() => {
  jest.clearAllMocks();
  (recentMfa as jest.Mock).mockResolvedValue({ client: accountClient, expiresAt: Date.now() + 300_000 });
  (accountClient!.rpc as jest.Mock).mockReturnValue({ abortSignal: async () => ({ data: [{ revoked_count: 1, revoked_current: false }], error: null }) });
  (accountClient!.auth.signOut as jest.Mock).mockResolvedValue({ error: null });
  (clearAccountCredentials as jest.Mock).mockResolvedValue(undefined);
});

it('does not mutate sessions when password/MFA confirmation fails', async () => {
  (recentMfa as jest.Mock).mockRejectedValue(new Error('verification failed'));
  await expect(run()).rejects.toThrow('verification failed');
  expect(accountClient!.rpc).not.toHaveBeenCalled();
  expect(clearAccountCredentials).not.toHaveBeenCalled();
});

it('sends only the selected session and scope after recent reauthentication', async () => {
  await expect(run()).resolves.toEqual({ count: 1, current: false });
  expect(recentMfa).toHaveBeenCalledWith('owner', 'fixture@example.invalid', 'synthetic-password', '123456', 'factor', expect.any(Function));
  expect(accountClient!.rpc).toHaveBeenCalledWith('revoke_device_sessions', { p_session_id: target.id, p_others: false, p_include_current: false });
});

it('requests other-session revocation while preserving the newly authenticated session', async () => {
  await revokeDeviceSessions('owner', 'fixture@example.invalid', 'synthetic-password', '123456', 'factor', null, signal(), () => {}, () => {});
  expect(accountClient!.rpc).toHaveBeenCalledWith('revoke_device_sessions', { p_session_id: null, p_others: true, p_include_current: false });
  expect(accountClient!.auth.signOut).not.toHaveBeenCalled();
});

it('rejects expired reauthentication before making a revocation request', async () => {
  (recentMfa as jest.Mock).mockResolvedValue({ client: accountClient, expiresAt: Date.now() - 1 });
  await expect(run()).rejects.toThrow('expired');
  expect(accountClient!.rpc).not.toHaveBeenCalled();
});

it('locks and clears credentials after current-device revocation even if the screen becomes stale', async () => {
  let stale = false;
  const lock = jest.fn(() => { stale = true; });
  await expect(run({ ...target, current: true }, () => { if (stale) throw new Error('screen stale'); }, lock)).rejects.toThrow('screen stale');
  expect(accountClient!.rpc).toHaveBeenCalledWith('revoke_device_sessions', { p_session_id: target.id, p_others: false, p_include_current: true });
  expect(lock).toHaveBeenCalledTimes(1);
  expect(accountClient!.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  expect(clearAccountCredentials).toHaveBeenCalledTimes(1);
});

it('clears credentials even if local SDK sign-out rejects after confirmed current revocation', async () => {
  (accountClient!.auth.signOut as jest.Mock).mockRejectedValue(new Error('offline'));
  const lock = jest.fn();
  await expect(run({ ...target, current: true }, () => {}, lock)).rejects.toThrow('offline');
  expect(lock).toHaveBeenCalledTimes(1);
  expect(clearAccountCredentials).toHaveBeenCalledTimes(1);
});
