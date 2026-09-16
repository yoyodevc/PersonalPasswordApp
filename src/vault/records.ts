import type { VaultEntry } from './schema';

export type RecordInput = Omit<VaultEntry, 'id' | 'createdUtc' | 'updatedUtc'>;

export function createEntry(input: RecordInput, id: string, now: string): VaultEntry {
  validateRecordInput(input);
  return { ...input, id, createdUtc: now, updatedUtc: now };
}

export function updateEntry(entry: VaultEntry, input: RecordInput, now: string): VaultEntry {
  validateRecordInput(input);
  return { ...input, id: entry.id, createdUtc: entry.createdUtc, updatedUtc: now };
}

export function deleteEntry(entries: VaultEntry[], id: string): VaultEntry[] {
  const result = entries.filter((entry) => entry.id !== id);
  if (result.length === entries.length) throw new Error('entry not found');
  return result;
}

export function filterEntries(entries: VaultEntry[], query: string, favoritesOnly: boolean): VaultEntry[] {
  const needle = query.toLowerCase();
  return entries
    .filter((entry) => !favoritesOnly || entry.favorite)
    .filter((entry) => !needle || [entry.title, entry.username, entry.url].some((value) => value.toLowerCase().includes(needle)))
    .slice()
    .sort((left, right) => left.title.toLowerCase().localeCompare(right.title.toLowerCase()) || left.id.localeCompare(right.id));
}

function validateRecordInput(input: RecordInput): void {
  text(input.title, 1, 200, 'title');
  text(input.username, 0, 1024, 'username');
  text(input.password, 1, 4096, 'password');
  text(input.url, 0, 2048, 'url');
  text(input.notes, 0, 16_384, 'notes');
  if (typeof input.favorite !== 'boolean') throw new Error('invalid favorite');
}

function text(value: unknown, min: number, max: number, label: string): void {
  if (typeof value !== 'string' || value.length < min || value.length > max || hasUnpairedSurrogate(value)) {
    throw new Error(`invalid ${label}`);
  }
}

function hasUnpairedSurrogate(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (next < 0xdc00 || next > 0xdfff) return true;
      index += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) return true;
  }
  return false;
}
