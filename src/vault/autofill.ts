import type { VaultEntry } from './schema';

export type AutofillEntry = Pick<VaultEntry, 'title' | 'username' | 'password'>;

export function toAutofillEntries(entries: readonly (AutofillEntry & Pick<VaultEntry, 'kind'>)[]): AutofillEntry[] {
  return entries.filter((entry) => entry.kind !== 'note' && entry.password !== '').map(({ title, username, password }) => ({ title, username, password }));
}
