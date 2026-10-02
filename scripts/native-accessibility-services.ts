import { fixtureScenario } from './native-accessibility-fixture';

export class SnapshotConflictError extends Error {}
export class SnapshotMfaError extends Error {}
export class SnapshotSessionRevokedError extends Error {}
export type DeviceSession = { id: string; label: string; lastActivity: string | null; current: boolean };
export type RemoteSnapshot = { vaultId: string; revision: number; envelope: Uint8Array; updatedUtc: string };

export async function readTotpState(_owner: string, ensure: () => void) {
  ensure();
  const empty = fixtureScenario() === 'mfa-setup';
  return { factorId: empty ? null : 'synthetic-factor', verified: !empty, factors: empty ? [] : [
    { id: 'synthetic-factor', name: 'Synthetic primary authenticator' },
    { id: 'synthetic-other', name: 'Synthetic secondary authenticator' },
  ] };
}
export async function enrollTotp(_owner: string, _email: string, _password: string, ensure: () => void) {
  ensure();
  return { id: 'synthetic-factor', secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', expiresAt: Date.now() + 300_000 };
}
export async function verifyTotp(_owner: string, _factor: string, _code: string, ensure: () => void) { ensure(); }
export async function recentMfa(_owner: string, _email: string, _password: string, _code: string, _factor: string, ensure: () => void) { ensure(); }
export async function removeTotp(_owner: string, _email: string, _password: string, _code: string, _factor: string, ensure: () => void, onRemoved: () => void) { ensure(); onRemoved(); }
export async function replaceTotp(owner: string, email: string, password: string, _code: string, factor: string, ensure: () => void) {
  return { ...await enrollTotp(owner, email, password, ensure), id: 'synthetic-replacement', replaces: factor };
}
export async function confirmTotpReplacement(_owner: string, _setup: { id: string; replaces: string; expiresAt: number }, _code: string, ensure: () => void) { ensure(); }
export async function listDeviceSessions(_owner: string, signal: AbortSignal, ensure: () => void): Promise<DeviceSession[]> {
  ensure();
  if (signal.aborted) throw new Error('Synthetic request cancelled');
  return [
    { id: 'current', label: 'Synthetic current phone', lastActivity: '2026-10-02T00:00:00Z', current: true },
    { id: 'other', label: 'Synthetic second phone', lastActivity: null, current: false },
  ];
}
export async function revokeDeviceSessions(_owner: string, _email: string, _password: string, _code: string, _factor: string, target: DeviceSession | null, _signal: AbortSignal, ensure: () => void, onCurrentRevoked: () => void) { ensure(); if (target?.current) onCurrentRevoked(); }
export async function readRemoteSnapshot(signal: AbortSignal): Promise<RemoteSnapshot> {
  if (signal.aborted) throw new Error('Synthetic request cancelled');
  return { vaultId: 'synthetic-remote', revision: 2, envelope: new Uint8Array([19, 2]), updatedUtc: '2026-10-02T00:00:00Z' };
}
export async function writeRemoteSnapshot(_revision: number, _envelope: Uint8Array, signal: AbortSignal) {
  if (signal.aborted) throw new Error('Synthetic request cancelled');
  return 3;
}
export const vaultIdForEnvelope = () => 'synthetic-remote';
