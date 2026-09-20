import type { VaultEntry } from './schema';

export type AutofillEntry = Pick<VaultEntry, 'title' | 'username' | 'password'>;

export function toAutofillEntries(entries: readonly AutofillEntry[]): AutofillEntry[] {
  return entries.map(({ title, username, password }) => ({ title, username, password }));
}
