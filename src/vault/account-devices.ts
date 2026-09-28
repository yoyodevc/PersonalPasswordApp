import { accountClient, clearAccountCredentials, withAccountOperation } from './account-client';
import { recentMfa } from './account-mfa';
import { SnapshotMfaError, SnapshotSessionRevokedError } from './snapshot-api';

export type DeviceSession = { id: string; label: string; lastActivity: string | null; current: boolean };

export function revokeDeviceSessions(ownerId: string, email: string, password: string, code: string, factorId: string, target: DeviceSession | null, signal: AbortSignal, ensure: () => void, onCurrentRevoked: () => void) {
  return withAccountOperation(async () => {
    const { client, expiresAt } = await recentMfa(ownerId, email, password, code, factorId, ensure);
    ensure();
    if (signal.aborted || Date.now() >= expiresAt) throw new Error('Account reauthentication expired.');
    const { data, error } = await client.rpc('revoke_device_sessions', {
      p_session_id: target?.id ?? null, p_others: target === null, p_include_current: target?.current ?? false,
    }).abortSignal(signal);
    if (error?.code === 'PT401') throw new SnapshotSessionRevokedError();
    if (error?.code === 'PT403') throw new Error('Account reauthentication expired.');
    if (error) throw new Error('Device sign-out could not be confirmed. Reload the device list before retrying.');
    const result = Array.isArray(data) && data.length === 1 ? data[0] : null;
    if (target?.current || result?.revoked_current === true) {
      onCurrentRevoked();
      try { await client.auth.signOut({ scope: 'local' }); }
      finally { await clearAccountCredentials(); }
    }
    ensure();
    if (!result || !Number.isSafeInteger(result.revoked_count) || result.revoked_count < 0 || typeof result.revoked_current !== 'boolean') {
      throw new Error('Device sign-out could not be confirmed. Reload the device list before retrying.');
    }
    return { count: result.revoked_count as number, current: result.revoked_current as boolean };
  });
}

export async function listDeviceSessions(ownerId: string, signal: AbortSignal, ensure: () => void): Promise<DeviceSession[]> {
  if (!accountClient) throw new Error('Account setup is not available yet.');
  const owner = await accountClient.auth.getUser();
  ensure();
  if (owner.error?.status === 401 || owner.error?.status === 403) throw new SnapshotSessionRevokedError();
  if (owner.error || owner.data.user?.id !== ownerId) throw new Error('Unable to verify your account. Sign in again.');
  const { data, error } = await accountClient.rpc('list_device_sessions').abortSignal(signal);
  ensure();
  if (error?.code === 'PT401') throw new SnapshotSessionRevokedError();
  if (error?.code === 'PT403') throw new SnapshotMfaError();
  if (error) throw new Error('Unable to load account devices. Retry when connected.');
  if (!Array.isArray(data)) throw new Error('The device list could not be verified.');
  const ids = new Set<string>();
  let currentCount = 0;
  return data.map((row): DeviceSession => {
    if (!row || typeof row.session_id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(row.session_id)
      || ids.has(row.session_id.toLowerCase()) || typeof row.device_label !== 'string' || !row.device_label.trim() || row.device_label.length > 128
      || typeof row.is_current !== 'boolean' || (row.last_activity !== null && (typeof row.last_activity !== 'string' || !Number.isFinite(Date.parse(row.last_activity))))) {
      throw new Error('The device list could not be verified.');
    }
    ids.add(row.session_id.toLowerCase());
    if (row.is_current && ++currentCount > 1) throw new Error('The device list could not be verified.');
    return { id: row.session_id, label: row.device_label.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' '), lastActivity: row.last_activity, current: row.is_current };
  });
}
