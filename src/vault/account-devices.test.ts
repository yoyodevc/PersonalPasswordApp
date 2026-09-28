import { accountClient } from './account-client';
import { listDeviceSessions } from './account-devices';
import { SnapshotMfaError, SnapshotSessionRevokedError } from './snapshot-api';

jest.mock('./account-client', () => ({ accountClient: { auth: { getUser: jest.fn() }, rpc: jest.fn() } }));

const row = { session_id: '22000000-0000-4000-8000-000000000011', device_label: 'Android', last_activity: '2026-09-28T00:00:00Z', is_current: true };
const list = () => listDeviceSessions('owner', new AbortController().signal, () => {});

beforeEach(() => {
  jest.clearAllMocks();
  (accountClient!.auth.getUser as jest.Mock).mockResolvedValue({ data: { user: { id: 'owner' } }, error: null });
  (accountClient!.rpc as jest.Mock).mockReturnValue({ abortSignal: async () => ({ data: [row], error: null }) });
});

it('lists only the server-provided device metadata without an owner parameter', async () => {
  expect(await list()).toEqual([{ id: row.session_id, label: 'Android', lastActivity: row.last_activity, current: true }]);
  expect(accountClient!.rpc).toHaveBeenCalledWith('list_device_sessions');
});

it('does not request device data after an account change', async () => {
  (accountClient!.auth.getUser as jest.Mock).mockResolvedValue({ data: { user: { id: 'other-owner' } }, error: null });
  await expect(list()).rejects.toThrow('verify your account');
  expect(accountClient!.rpc).not.toHaveBeenCalled();
});

it('classifies server MFA and revocation denial without exposing server details', async () => {
  for (const [code, kind] of [['PT403', SnapshotMfaError], ['PT401', SnapshotSessionRevokedError]] as const) {
    (accountClient!.rpc as jest.Mock).mockReturnValue({ abortSignal: async () => ({ data: null, error: { code, message: 'private server detail' } }) });
    await expect(list()).rejects.toBeInstanceOf(kind);
  }
});

it('rejects duplicate sessions, ambiguous current devices, and invalid activity metadata', async () => {
  for (const data of [[row, row], [row, { ...row, session_id: '22000000-0000-4000-8000-000000000012' }], [{ ...row, last_activity: 'invalid' }]]) {
    (accountClient!.rpc as jest.Mock).mockReturnValue({ abortSignal: async () => ({ data, error: null }) });
    await expect(list()).rejects.toThrow('could not be verified');
  }
});
