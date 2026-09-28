import { accountClient } from './account-client';
import { MAX_V2_ENVELOPE_BYTES, parseV2EnvelopeHeader } from './envelope-v2';

export type RemoteSnapshot = { vaultId: string; revision: number; envelope: Uint8Array; updatedUtc: string };

export class SnapshotConflictError extends Error {
  constructor() { super('The remote vault changed. Inspect it again before choosing a version.'); }
}

export class SnapshotMfaError extends Error {
  constructor() { super('Complete account MFA before syncing.'); }
}

export class SnapshotSessionRevokedError extends Error {
  constructor() { super('Account session is no longer active. Sign in again.'); }
}

async function requireMfaSession(signal: AbortSignal) {
  if (!accountClient) throw new Error('Account sync is not configured.');
  const assurance = await accountClient.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assurance.error || assurance.data.currentLevel !== 'aal2') throw new SnapshotMfaError();
  const session = await accountClient.rpc('assert_sync_session').abortSignal(signal);
  if (session.error?.code === 'PT401') throw new SnapshotSessionRevokedError();
  if (session.error) throw new Error('Unable to validate the account session. Retry when connected.');
  return accountClient;
}

export async function readRemoteSnapshot(signal: AbortSignal): Promise<RemoteSnapshot | null> {
  const client = await requireMfaSession(signal);
  const { data, error } = await client.from('vault_snapshots')
    .select('vault_id,revision,envelope,updated_at').abortSignal(signal).maybeSingle();
  if (error) throw new Error('Unable to download the encrypted vault. Retry when connected.');
  if (!data) return null;
  if (typeof data.envelope !== 'string' || data.envelope.length > MAX_V2_ENVELOPE_BYTES * 2 + 2
    || data.envelope.length % 2 !== 0 || !/^\\x[0-9a-f]+$/i.test(data.envelope)
    || !Number.isSafeInteger(data.revision) || data.revision < 1
    || typeof data.vault_id !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(data.vault_id)
    || typeof data.updated_at !== 'string' || !Number.isFinite(Date.parse(data.updated_at))) {
    throw new Error('The downloaded snapshot is invalid. Your local vault is unchanged.');
  }
  const envelope = new Uint8Array((data.envelope.length - 2) / 2);
  for (let index = 0; index < envelope.length; index += 1) envelope[index] = parseInt(data.envelope.slice(index * 2 + 2, index * 2 + 4), 16);
  if (vaultIdForEnvelope(envelope) !== data.vault_id.toLowerCase()) throw new Error('The downloaded snapshot identity is invalid.');
  return { vaultId: data.vault_id, revision: data.revision, envelope, updatedUtc: data.updated_at };
}

export async function writeRemoteSnapshot(expectedRevision: number, envelope: Uint8Array, signal: AbortSignal): Promise<number> {
  const client = await requireMfaSession(signal);
  const vaultId = vaultIdForEnvelope(envelope);
  const chunks: string[] = [];
  for (let offset = 0; offset < envelope.length; offset += 4096) chunks.push(Array.from(envelope.subarray(offset, offset + 4096), (byte) => byte.toString(16).padStart(2, '0')).join(''));
  const encoded = '\\x' + chunks.join('');
  const { data, error } = await client.rpc('commit_vault_snapshot', {
    p_vault_id: vaultId, p_expected_revision: expectedRevision, p_envelope: encoded,
  }).abortSignal(signal);
  if (error?.code === 'PT409') throw new SnapshotConflictError();
  if (error?.code === 'PT401') throw new SnapshotSessionRevokedError();
  if (error?.code === 'PT403') throw new SnapshotMfaError();
  if (error || !Number.isSafeInteger(data) || data < 1) {
    throw new Error('Upload could not be confirmed. Inspect the remote vault before retrying.');
  }
  return data;
}

export function vaultIdForEnvelope(envelope: Uint8Array): string {
  const hex = Array.from(parseV2EnvelopeHeader(envelope).vaultId, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
