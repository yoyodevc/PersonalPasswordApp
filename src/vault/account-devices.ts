import { accountClient } from './account-client';
import { SnapshotMfaError, SnapshotSessionRevokedError } from './snapshot-api';

export type DeviceSession = { id: string; label: string; lastActivity: string | null; current: boolean };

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
