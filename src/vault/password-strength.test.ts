import { analyzePasswordStrength, estimatePasswordStrength } from './password-strength';
import { createEntry } from './records';
import type { SessionSnapshot } from './session';

describe('local password strength', () => {
  it('recognizes common, repeated and keyboard passwords and gives actionable feedback', () => {
    for (const password of ['password', 'aaaaaa', 'qwerty123']) {
      const result = estimatePasswordStrength(password)!;
      expect(result.score).toBeLessThanOrEqual(2);
      expect(result.warning || result.suggestions.join('')).not.toBe('');
      expect(result).not.toHaveProperty('password');
      expect(result).not.toHaveProperty('crackTimes');
    }
    expect(estimatePasswordStrength('cedar lantern orbit meadow canyon')!.score).toBeGreaterThanOrEqual(3);
    expect(estimatePasswordStrength('')).toBeNull();
    expect(estimatePasswordStrength('x'.repeat(257))!.limited).toBe(true);
  });

  it('analyzes only nonempty credential passwords and returns nothing after lock', () => {
    const now = '2026-09-28T00:00:00.000Z';
    const input = { title: 'Login', username: '', password: 'password', url: '', notes: '', favorite: false };
    const login = createEntry(input, 'login', now);
    const note = createEntry({ ...input, kind: 'note', password: '', notes: 'Private body' }, 'note', now);
    const state: SessionSnapshot = { status: 'unlocked', dirty: false, payload: { schemaVersion: 1, vaultId: 'vault', createdUtc: now, updatedUtc: now, settings: { idleLockMinutes: 5 }, entries: [login, note, { ...login, id: 'empty', password: '' }] } };
    expect(analyzePasswordStrength(state)?.map((result) => result.id)).toEqual(['login']);
    state.payload.entries[0].password = 'cedar lantern orbit meadow canyon';
    expect(analyzePasswordStrength(state)![0].score).toBeGreaterThanOrEqual(3);
    expect(analyzePasswordStrength({ status: 'locked' })).toBeNull();
    expect(analyzePasswordStrength({ status: 'starting' })).toBeNull();
    expect(analyzePasswordStrength({ status: 'no-vault' })).toBeNull();
  });
});
