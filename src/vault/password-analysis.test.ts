import { analyzePasswordReuse } from './password-analysis';
import type { SessionSnapshot } from './session';

function snapshot(passwords: string[]): Extract<SessionSnapshot, { status: 'unlocked' }> {
  return {
    status: 'unlocked', dirty: false,
    payload: {
      schemaVersion: 1, vaultId: 'vault', createdUtc: '2026-09-28T00:00:00.000Z', updatedUtc: '2026-09-28T00:00:00.000Z', settings: { idleLockMinutes: 5 },
      entries: passwords.map((password, index) => ({ id: `record-${index}`, title: 'Login', username: '', password, url: '', notes: '', favorite: false, createdUtc: '2026-09-28T00:00:00.000Z', updatedUtc: '2026-09-28T00:00:00.000Z' })),
    },
  };
}

describe('local password reuse', () => {
  it('groups exact nonempty matches and counts affected credentials separately', () => {
    const state = snapshot(['PrivateSecret', 'PrivateSecret', 'PrivateSecret', 'second', 'second', 'PrivateSecret ', 'privatesecret', '', '']);
    const result = analyzePasswordReuse(state);
    expect(result).toEqual({ groups: [['record-0', 'record-1', 'record-2'], ['record-3', 'record-4']], affectedCount: 5 });
    expect(JSON.stringify(result)).not.toContain('PrivateSecret');
  });

  it('excludes notes and compares different credentials without normalization', () => {
    const state = snapshot(['secret', 'Secret', 'secret ', '', 'secret']);
    state.payload.entries[4].kind = 'note';
    expect(analyzePasswordReuse(state)).toEqual({ groups: [], affectedCount: 0 });
    state.payload.entries[4].kind = 'login';
    state.payload.entries[4].id = 'record-0';
    expect(analyzePasswordReuse(state)).toEqual({ groups: [], affectedCount: 0 });
  });

  it('reflects edits and deletion and returns no data outside an unlocked session', () => {
    const state = snapshot(['same', 'same', 'unique']);
    expect(analyzePasswordReuse(state)?.affectedCount).toBe(2);
    state.payload.entries[1].password = 'changed';
    expect(analyzePasswordReuse(state)?.affectedCount).toBe(0);
    state.payload.entries[1].password = 'same';
    state.payload.entries.splice(0, 1);
    expect(analyzePasswordReuse(state)?.affectedCount).toBe(0);
    for (const status of ['starting', 'no-vault', 'locked'] as const) expect(analyzePasswordReuse({ status })).toBeNull();
  });
});
