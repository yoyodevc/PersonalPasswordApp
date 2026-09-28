import { withAccountOperation } from './account-client';

jest.mock('expo-secure-store', () => ({}));

it('serializes MFA completion and sign-out so a late response cannot restore signed-out credentials', async () => {
  let finish!: () => void;
  const gate = new Promise<void>((resolve) => { finish = resolve; });
  const events: string[] = [];
  let credential: string | null = 'initial';
  const verify = withAccountOperation(async () => { await gate; credential = 'mfa'; events.push('verify'); });
  const signOut = withAccountOperation(async () => { credential = null; events.push('sign-out'); });
  await Promise.resolve();
  expect(events).toEqual([]);
  finish();
  await Promise.all([verify, signOut]);
  expect(events).toEqual(['verify', 'sign-out']);
  expect(credential).toBeNull();
  await expect(withAccountOperation(async () => { throw new Error('synthetic failure'); })).rejects.toThrow();
  await expect(withAccountOperation(async () => 'next account action')).resolves.toBe('next account action');
});
