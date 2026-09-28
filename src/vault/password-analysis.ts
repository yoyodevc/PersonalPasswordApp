import type { SessionSnapshot } from './session';

export type PasswordReuse = { groups: string[][]; affectedCount: number };

export function analyzePasswordReuse(snapshot: SessionSnapshot): PasswordReuse | null {
  if (snapshot.status !== 'unlocked') return null;
  const passwords = new Map<string, Set<string>>();
  for (const entry of snapshot.payload.entries) {
    if (entry.kind === 'note' || entry.password === '') continue;
    const ids = passwords.get(entry.password) ?? new Set<string>();
    ids.add(entry.id);
    passwords.set(entry.password, ids);
  }
  const groups = [...passwords.values()].filter((ids) => ids.size > 1).map((ids) => [...ids]);
  return { groups, affectedCount: groups.reduce((count, ids) => count + ids.length, 0) };
}
