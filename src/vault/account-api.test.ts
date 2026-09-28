import { createClient } from '@supabase/supabase-js';
import { ACCOUNT_STORAGE_KEY, secureAccountStorage } from './account-client';

const mockStored = new Map<string, string>();
jest.mock('react-native-url-polyfill/auto', () => ({}));
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: async (key: string) => mockStored.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockStored.set(key, value); },
  deleteItemAsync: async (key: string) => { mockStored.delete(key); },
}));

it('uses the real Supabase client request contract and native storage across restart and sign-out', async () => {
  const user = { id: '12345678-1234-4234-8234-123456789abc', aud: 'authenticated', role: 'authenticated', email: 'fixture@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-09-28T00:00:00.000Z' };
  const token = { access_token: 'SyntheticAccessToken', refresh_token: 'SyntheticRefreshToken', token_type: 'bearer', expires_in: 3600, user };
  const fetcher = jest.fn(async (input: RequestInfo | URL) => String(input).includes('/logout') ? new Response(null, { status: 204 }) : new Response(JSON.stringify(token), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  const options = { auth: { storage: secureAccountStorage, storageKey: ACCOUNT_STORAGE_KEY, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: fetcher as typeof fetch } };
  const client = createClient('https://fixture.supabase.co', 'sb_publishable_fixture', options);
  const result = await client.auth.signInWithPassword({ email: user.email, password: 'AccountPasswordOnly' });
  expect(result.error).toBeNull();
  const [url, request] = (fetcher as jest.Mock).mock.calls[0];
  expect(url).toContain('/auth/v1/token?grant_type=password');
  expect(JSON.parse(request.body)).toMatchObject({ email: user.email, password: 'AccountPasswordOnly' });
  for (const field of ['masterPassword', 'vaultKey', 'payload', 'entries']) expect(JSON.parse(request.body)).not.toHaveProperty(field);
  expect(mockStored.has(ACCOUNT_STORAGE_KEY)).toBe(true);
  const restarted = createClient('https://fixture.supabase.co', 'sb_publishable_fixture', options);
  expect((await restarted.auth.getSession()).data.session?.user.id).toBe(user.id);
  expect((await client.auth.signOut({ scope: 'local' })).error).toBeNull();
  expect(mockStored.has(ACCOUNT_STORAGE_KEY)).toBe(false);
  client.auth.stopAutoRefresh();
  restarted.auth.stopAutoRefresh();
});
