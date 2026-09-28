import 'react-native-url-polyfill/auto';
import { createClient, processLock } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

export const ACCOUNT_STORAGE_KEY = 'personal-password-account';
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
export const secureAccountStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key, options),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value, options),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key, options),
};

const projectUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
function configured(): boolean {
  if (!projectUrl || !publishableKey?.startsWith('sb_publishable_')) return false;
  try {
    const url = new URL(projectUrl);
    return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash && url.pathname === '/';
  } catch {
    return false;
  }
}

export const accountClient = configured() ? createClient(projectUrl!, publishableKey!, {
  auth: { storage: secureAccountStorage, storageKey: ACCOUNT_STORAGE_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, lock: processLock },
}) : null;

let accountOperation = Promise.resolve();
export function withAccountOperation<T>(operation: () => Promise<T>): Promise<T> {
  const result = accountOperation.then(operation, operation);
  accountOperation = result.then(() => undefined, () => undefined);
  return result;
}

export async function clearAccountCredentials(): Promise<void> {
  const results = await Promise.allSettled([ACCOUNT_STORAGE_KEY, `${ACCOUNT_STORAGE_KEY}-code-verifier`, `${ACCOUNT_STORAGE_KEY}-user`].map((key) => secureAccountStorage.removeItem(key)));
  if (results.some((result) => result.status === 'rejected')) throw new Error('Unable to clear account credentials');
}
