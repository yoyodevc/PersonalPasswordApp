import { createEntry, deleteEntry, filterEntries, updateEntry, type RecordInput } from './records';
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
