import { changeLabel, createEntry, deleteEntry, filterEntries, updateEntry, type RecordInput } from './records';
import { parseVaultPayload } from './schema';
import type { VaultEntry } from './schema';

const input: RecordInput = {
  title: 'GitHub',
  username: 'user@example.com',
  password: '  exact secret  ',
  url: 'https://github.com',
  notes: 'note',
  favorite: true,
};

const entries: VaultEntry[] = [
  { ...createEntry(input, 'b-id', '2026-09-16T00:00:00.000Z'), title: 'Zoo' },
  { ...createEntry({ ...input, title: 'Alpha', favorite: false }, 'a-id', '2026-09-16T00:00:00.000Z') },
];

describe('vault records', () => {
  it('creates and edits bounded secure notes and searches their body locally', () => {
    const note = createEntry({ ...input, kind: 'note', username: '', password: '', url: '', notes: 'Private body sentinel', folder: 'Personal', tags: ['Paper'] }, 'id', '2026-09-16T00:00:00.000Z');
    expect(filterEntries([note], 'body sentinel', false)).toEqual([note]);
    expect(updateEntry(note, { ...note, notes: 'Updated body' }, note.updatedUtc)).toMatchObject({ kind: 'note', notes: 'Updated body', password: '' });
    expect(() => createEntry({ ...note, notes: '' }, 'id', note.updatedUtc)).toThrow('notes');
    expect(() => createEntry({ ...note, notes: 'x'.repeat(16_385) }, 'id', note.updatedUtc)).toThrow('notes');
    expect(() => createEntry({ ...note, password: 'secret' }, 'id', note.updatedUtc)).toThrow('password');
  });
  it('normalizes labels and filters their assignments locally', () => {
    const labeled = createEntry({ ...input, folder: ' Work ', tags: [' Team ', 'Team', '', 'Personal'] }, 'id', '2026-09-16T00:00:00.000Z');
    expect(labeled).toMatchObject({ folder: 'Work', tags: ['Team', 'Personal'] });
    expect(filterEntries([labeled], 'team', false, { folder: 'Work', tag: 'Team' })).toEqual([labeled]);
    expect(filterEntries([labeled], '', false, { tag: 'Other' })).toEqual([]);
    expect(createEntry(input, 'id', labeled.createdUtc)).toMatchObject({ folder: null, tags: [] });
    expect(() => createEntry({ ...input, tags: Array.from({ length: 21 }, (_, index) => `${index}`) }, 'id', labeled.createdUtc)).toThrow('tags');
    expect(() => changeLabel([labeled], 'folder', 'Work', ' ', labeled.createdUtc)).toThrow('folder');
  });

  it('renames and removes assignments without deleting credentials', () => {
    const labeled = createEntry({ ...input, folder: 'Work', tags: ['Team', 'Personal'] }, 'id', '2026-09-16T00:00:00.000Z');
    const renamed = changeLabel(changeLabel([labeled], 'folder', 'Work', 'Office', labeled.createdUtc), 'tag', 'Team', 'Personal', labeled.createdUtc);
    expect(renamed[0]).toMatchObject({ folder: 'Office', tags: ['Personal'], password: input.password });
    const removed = changeLabel(changeLabel(renamed, 'folder', 'Office', null, labeled.createdUtc), 'tag', 'Personal', null, labeled.createdUtc);
    expect(removed).toHaveLength(1);
    expect(removed[0]).toMatchObject({ folder: null, tags: [], id: 'id', password: input.password });
  });

  it('opens old records with empty labels and rejects malformed encrypted labels', () => {
    const old = { ...input, id: '12345678-1234-4234-8234-123456789abc', createdUtc: '2026-09-16T00:00:00.000Z', updatedUtc: '2026-09-16T00:00:00.000Z' };
    const payload = { schemaVersion: 1, vaultId: old.id, createdUtc: old.createdUtc, updatedUtc: old.updatedUtc, settings: { idleLockMinutes: 5 }, entries: [old] };
    expect(parseVaultPayload(JSON.stringify(payload)).entries[0]).toMatchObject({ folder: null, tags: [] });
    for (const labels of [{ folder: '' }, { tags: ['same', 'same'] }, { tags: ['x'.repeat(65)] }, { tags: 'tag' }]) {
      expect(() => parseVaultPayload(JSON.stringify({ ...payload, entries: [{ ...old, ...labels }] }))).toThrow();
    }
  });
  it('creates and updates without changing secret text', () => {
    const created = createEntry(input, 'id', '2026-09-16T00:00:00.000Z');
    expect(created.password).toBe('  exact secret  ');
    expect(updateEntry(created, { ...input, title: 'New title' }, '2026-09-16T00:01:00.000Z')).toMatchObject({
      id: 'id',
      title: 'New title',
      password: '  exact secret  ',
      updatedUtc: '2026-09-16T00:01:00.000Z',
    });
  });

  it('filters title, username, URL, favorites, and stable title order', () => {
    expect(filterEntries(entries, '', false).map((entry) => entry.title)).toEqual(['Alpha', 'Zoo']);
    expect(filterEntries(entries, 'EXAMPLE.COM', false)).toHaveLength(2);
    expect(filterEntries(entries, 'zoo', true).map((entry) => entry.id)).toEqual(['b-id']);
  });

  it('deletes by id and rejects invalid input', () => {
    expect(deleteEntry(entries, 'a-id').map((entry) => entry.id)).toEqual(['b-id']);
    expect(() => createEntry({ ...input, title: '' }, 'id', input.title)).toThrow('title');
  });
});
