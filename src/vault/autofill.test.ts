import { toAutofillEntries } from './autofill';
import type { VaultEntry } from './schema';

const entry: VaultEntry = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Example',
  username: 'person@example.com',
  password: 'correct horse battery staple',
  url: 'https://example.com/login',
  notes: 'private note',
  favorite: true,
  createdUtc: '2026-09-20T00:00:00.000Z',
  updatedUtc: '2026-09-20T00:00:00.000Z',
};

describe('toAutofillEntries', () => {
  it('exports only the fields required to fill a login', () => {
    expect(toAutofillEntries([entry])).toEqual([{
      title: 'Example',
      username: 'person@example.com',
      password: 'correct horse battery staple',
    }]);
  });

  it('preserves empty usernames for password-only logins', () => {
    expect(toAutofillEntries([{ ...entry, username: '' }])).toEqual([{
      title: 'Example',
      username: '',
      password: 'correct horse battery staple',
    }]);
  });
});
