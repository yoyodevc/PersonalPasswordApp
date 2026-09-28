import { accountClient } from './account-client';
import { buildV2EnvelopeHeader } from './envelope-v2';
import { readRemoteSnapshot, writeRemoteSnapshot, SnapshotConflictError, SnapshotMfaError, SnapshotSessionRevokedError, vaultIdForEnvelope } from './snapshot-api';

jest.mock('./account-client', () => ({ accountClient: { from: jest.fn(), rpc: jest.fn(), auth: { mfa: { getAuthenticatorAssuranceLevel: jest.fn() } } } }));

beforeEach(() => {
  (accountClient!.auth.mfa.getAuthenticatorAssuranceLevel as jest.Mock).mockResolvedValue({ data: { currentLevel: 'aal2' }, error: null });
});

const fixture = () => {
  const bytes = new Uint8Array(152);
  bytes.set(buildV2EnvelopeHeader({ iterations: 3, memoryKiB: 65536, parallelism: 1,
    salt: new Uint8Array(16), vaultId: new Uint8Array(16), wrappingNonce: new Uint8Array(12), payloadNonce: new Uint8Array(12), ciphertextLength: 0 }));
  bytes.fill(0xa5, 88);
  return bytes;
};
const signal = () => new AbortController().signal;

it('denies sync before MFA even when the account already has a session', async () => {
  (accountClient!.auth.mfa.getAuthenticatorAssuranceLevel as jest.Mock).mockResolvedValue({ data: { currentLevel: 'aal1' }, error: null });
  await expect(readRemoteSnapshot(signal())).rejects.toBeInstanceOf(SnapshotMfaError);
  await expect(writeRemoteSnapshot(0, fixture(), signal())).rejects.toBeInstanceOf(SnapshotMfaError);
});

it('denies a revoked server session before reading or uploading ciphertext', async () => {
  (accountClient!.rpc as jest.Mock).mockImplementation(() => ({ abortSignal: async () => ({ data: null, error: { code: 'PT401' } }) }));
  await expect(readRemoteSnapshot(signal())).rejects.toBeInstanceOf(SnapshotSessionRevokedError);
  await expect(writeRemoteSnapshot(0, fixture(), signal())).rejects.toBeInstanceOf(SnapshotSessionRevokedError);
});

it('round trips only opaque bytes and revision metadata through two synthetic clients', async () => {
  let stored: any = null;
  let revision = 0;
  const client = accountClient!;
  (client.from as jest.Mock).mockImplementation(() => {
    const query: { select: jest.Mock; abortSignal: jest.Mock; maybeSingle: () => Promise<{ data: any; error: null }> } = { select: jest.fn(() => query), abortSignal: jest.fn(() => query), maybeSingle: async () => ({ data: stored, error: null }) };
    return query;
  });
  (client.rpc as jest.Mock).mockImplementation((_name, input) => ({ abortSignal: async () => {
    if (_name === 'assert_sync_session') return { data: null, error: null };
    if (input.p_expected_revision !== revision) return { data: null, error: { code: 'PT409' } };
    revision += 1;
    stored = { envelope: input.p_envelope, vault_id: input.p_vault_id, revision, updated_at: '2026-09-28T00:00:00Z' };
    return { data: revision, error: null };
  } }));
  const first = fixture();
  expect(await readRemoteSnapshot(signal())).toBeNull();
  expect(await writeRemoteSnapshot(0, first, signal())).toBe(1);
  const second = await readRemoteSnapshot(signal());
  expect(second!.envelope).toEqual(first);
  expect(second!.vaultId).toBe(vaultIdForEnvelope(first));
  const changed = first.slice();
  changed[151] = 0x5a;
  expect(await writeRemoteSnapshot(1, changed, signal())).toBe(2);
  await expect(writeRemoteSnapshot(1, first, signal())).rejects.toBeInstanceOf(SnapshotConflictError);
  expect((await readRemoteSnapshot(signal()))!.envelope).toEqual(changed);
  const input = (client.rpc as jest.Mock).mock.calls.find((call) => call[0] === 'commit_vault_snapshot')![1];
  expect(Object.keys(input).sort()).toEqual(['p_envelope', 'p_expected_revision', 'p_vault_id']);
  expect(input.p_envelope).toMatch(/^\\x[0-9a-f]+$/);
});

it('rejects malformed framing and metadata before returning a downloadable snapshot', async () => {
  (accountClient!.rpc as jest.Mock).mockImplementation(() => ({ abortSignal: async () => ({ data: null, error: null }) }));
  const bytes = fixture();
  const row = { envelope: '\\x' + Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(''), vault_id: vaultIdForEnvelope(bytes), revision: 1, updated_at: '2026-09-28T00:00:00Z' };
  for (const corrupt of [{ ...row, envelope: '\\x00' }, { ...row, revision: 0 }, { ...row, vault_id: '10000000-0000-0000-0000-000000000000' }, { ...row, updated_at: 'invalid' }]) {
    (accountClient!.from as jest.Mock).mockImplementation(() => {
      const query = { select: () => query, abortSignal: () => query, maybeSingle: async () => ({ data: corrupt, error: null }) };
      return query;
    });
    await expect(readRemoteSnapshot(signal())).rejects.toThrow();
  }
});
