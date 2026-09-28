import type { VaultEntry } from './schema';

export type RecordInput = Omit<VaultEntry, 'id' | 'createdUtc' | 'updatedUtc'>;

export function createEntry(input: RecordInput, id: string, now: string): VaultEntry {
  validateRecordInput(input);
  return { ...input, ...normalizeLabels(input), id, createdUtc: now, updatedUtc: now };
}

export function updateEntry(entry: VaultEntry, input: RecordInput, now: string): VaultEntry {
  validateRecordInput(input);
  return { ...input, ...normalizeLabels(input), id: entry.id, createdUtc: entry.createdUtc, updatedUtc: now };
}

export function deleteEntry(entries: VaultEntry[], id: string): VaultEntry[] {
  const result = entries.filter((entry) => entry.id !== id);
  if (result.length === entries.length) throw new Error('entry not found');
  return result;
}

export function filterEntries(entries: VaultEntry[], query: string, favoritesOnly: boolean, labels: { folder?: string; tag?: string } = {}): VaultEntry[] {
  const needle = query.toLowerCase();
  return entries
    .filter((entry) => !favoritesOnly || entry.favorite)
    .filter((entry) => !labels.folder || entry.folder === labels.folder)
    .filter((entry) => !labels.tag || entry.tags?.includes(labels.tag))
    .filter((entry) => !needle || [entry.title, entry.username, entry.url, entry.kind === 'note' ? entry.notes : '', entry.folder ?? '', ...(entry.tags ?? [])].some((value) => value.toLowerCase().includes(needle)))
    .slice()
    .sort((left, right) => left.title.toLowerCase().localeCompare(right.title.toLowerCase()) || left.id.localeCompare(right.id));
}

export function changeLabel(entries: VaultEntry[], kind: 'folder' | 'tag', name: string, replacement: string | null, now: string): VaultEntry[] {
  if (replacement !== null) text(replacement.trim(), 1, 64, kind);
  const next = replacement?.trim() ?? null;
  return entries.map((entry) => {
    if (kind === 'folder' && entry.folder === name) return { ...entry, folder: next, updatedUtc: now };
    if (kind === 'tag' && entry.tags?.includes(name)) {
      return { ...entry, tags: [...new Set(entry.tags.flatMap((tag) => tag === name ? (next === null ? [] : [next]) : [tag]))], updatedUtc: now };
    }
    return entry;
  });
}

function normalizeLabels(input: RecordInput): { folder: string | null; tags: string[] } {
  const folder = input.folder?.trim() || null;
  const tags = [...new Set((input.tags ?? []).map((tag) => tag.trim()).filter(Boolean))];
  if (folder !== null) text(folder, 1, 64, 'folder');
  if (tags.length > 20) throw new Error('invalid tags');
  tags.forEach((tag) => text(tag, 1, 64, 'tag'));
  return { folder, tags };
}

function validateRecordInput(input: RecordInput): void {
  if (input.kind !== undefined && input.kind !== 'login' && input.kind !== 'note') throw new Error('invalid record kind');
  const note = input.kind === 'note';
  text(input.title, 1, 200, 'title');
  text(input.username, 0, note ? 0 : 1024, 'username');
  text(input.password, note ? 0 : 1, note ? 0 : 4096, 'password');
  text(input.url, 0, note ? 0 : 2048, 'url');
  text(input.notes, note ? 1 : 0, 16_384, 'notes');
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
